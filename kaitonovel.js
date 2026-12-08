'use strict';
Object.defineProperty(exports, "__esModule", { value: true });
var fetchLib = require("@libs/fetch");
var parseHTML = require("cheerio").load;
var novelStatus = require("@libs/novelStatus");
var filters = require("@libs/filterInputs");
var perr = require("@libs/pluginError");

// ---------- shared helpers ----------
function entriesOf(feed) {
    var e = feed && feed.feed ? feed.feed.entry : null;
    if (!e) return [];
    return Array.isArray(e) ? e : [e];
}
function coverUrl(u) {
    if (!u) return void 0;
    return u.replace(/\/s\d+(-w\d+)?(-h\d+)?(-c)?\//, "/w600-h800/");
}
function grabBody(html) {
    var m = html.match(/<div[^>]+(?:id|class)\s*=\s*["'][^"']*(?:post-body|entry-content)[^"']*["'][^>]*>/i);
    if (!m) return null;
    var i = html.indexOf(m[0]) + m[0].length, depth = 1, n = html.length;
    while (i < n && depth > 0) {
        var lt = html.indexOf("<", i);
        if (lt < 0) break;
        if (html.charAt(lt + 1) === "/") {
            if (/^<\/div[\s>]/i.test(html.slice(lt, lt + 7))) depth--;
            i = html.indexOf(">", lt) + 1;
        }
        else if (/^<div[\s>]/i.test(html.slice(lt, lt + 6))) { depth++; i = html.indexOf(">", lt) + 1; }
        else { i = html.indexOf(">", lt) + 1; }
    }
    return html.slice(html.indexOf(m[0]), i);
}
function sanitizeBody(body, baseUrl) {
    var $ = parseHTML(body);
    $("script, style, ins, noscript, iframe, form, [hidden]").remove();
    if (baseUrl) {
        $("img").each(function () {
            var img = $(this), src = img.attr("src");
            if (!src) return;
            if (/^[a-z][a-z\d+.-]*:/i.test(src)) return;
            img.attr("src", new URL(src, baseUrl).href);
        });
    }
    $("*").each(function () {
        var el = this, attribs = el.attribs || {};
        for (var name in attribs) {
            if (/^on/i.test(name) || (name === "href" && /^javascript:/i.test(attribs[name]))) $(el).removeAttr(name);
        }
    });
    return $.html();
}
function isChallenge(html) {
    return !html || /just a moment|bot verif|cloudflare|enable javascript/i.test(html.slice(0, 2000));
}
var OFF = 24;
var META_LABELS = { "Tamat": 1, "English": 1, "Lanjut": 1, "Short Story": 1 };

// ---------- source: Kaito (Blogger feed, via fetchApi) ----------
var kaito = {
    id: "kaito",
    prefix: "kaito/",
    site: "https://zerokaito.blogspot.com",
    labelCache: null,
    abs: function (path) { return path.indexOf("http") === 0 ? path : this.site + "/" + path.replace(/^\/+/, ""); },
    fetchJson: function (url) {
        return fetchLib.fetchApi(url).then(function (resp) {
            return resp.text().then(function (text) {
                perr.checkResponse(resp, { notFoundCode: perr.PluginError.NotFound });
                try { return JSON.parse(text); }
                catch (e) { throw perr.createPluginError(perr.PluginError.InvalidResponse, { url: url, message: "not json: " + ((e && e.message) || "") }); }
            });
        });
    },
    getLabels: function () {
        var self = this;
        if (this.labelCache) return this.labelCache;
        return this.labelCache = this.fetchJson(this.site + "/feeds/posts/default?alt=json&max-results=1").then(function (top) {
            var cats = (top && top.feed && top.feed.category) || [];
            var labels = [];
            cats.forEach(function (cat) {
                var g = cat && cat.term;
                if (g && !META_LABELS[g]) labels.push(g);
            });
            return Promise.all(labels.map(function (g) {
                // scan 15 posts per label: first post with a thumbnail wins (latest may be text-only)
                return self.fetchJson(self.site + "/feeds/posts/default/-/" + encodeURIComponent(g) + "?alt=json&max-results=15").then(function (lf) {
                    var entries = entriesOf(lf);
                    var thumb;
                    entries.forEach(function (e) { if (!thumb && e && e["media$thumbnail"] && e["media$thumbnail"].url) thumb = e["media$thumbnail"].url; });
                    return { label: g, cover: coverUrl(thumb), updated: (entries[0] && entries[0].published && entries[0].published.$t) || "" };
                });
            }));
        });
    },
    fetchAllEntries: function (label) {
        var self = this;
        return (async function () {
            var all = [], s = 1, feed, chunk, total = Infinity, hasNext, ids = {};
            while (s <= total) {
                feed = await self.fetchJson(self.site + "/feeds/posts/default/-/" + encodeURIComponent(label) + "?alt=json&max-results=15&start-index=" + s);
                chunk = entriesOf(feed);
                if (chunk.length === 0) break;
                total = (feed.feed && feed.feed.openSearch$totalResults && Number(feed.feed.openSearch$totalResults.$t)) || s + chunk.length - 1;
                chunk.forEach(function (e) { if (e && e.id && e.id.$t) { if (!ids[e.id.$t]) { ids[e.id.$t] = 1; all.push(e); } } });
                // Blogger pages reflow (13-15 posts), arithmetic start-index skips posts in shrunken
                // pages and its own rel=next is arithmetic (skips the same ones). Overlap by 2, dedupe by id.
                hasNext = (feed.feed && feed.feed.link || []).some(function (x) { return x.rel === "next"; });
                s += hasNext ? 13 : 15;
            }
            return all;
        })();
    },
    list: function (page, ctx) {
        var self = this;
        return this.getLabels().then(function (list) {
            var seri = ((ctx && ctx.filters && ctx.filters.seri && ctx.filters.seri.value) || "").toLowerCase();
            if (seri) list = list.filter(function (x) { return x.label.toLowerCase().indexOf(seri) !== -1; });
            list.sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); });
            var off = OFF * (page - 1);
            return list.slice(off, off + OFF).map(function (x) { return { name: x.label, cover: x.cover, path: self.prefix + "series/" + encodeURIComponent(x.label) }; });
        });
    },
    parseNovel: function (path) {
        var self = this;
        return (async function () {
            var m = path.match(/^series\/(.+)$/);
            if (!m) throw perr.createPluginError(perr.PluginError.InvalidResponse, { url: path });
            var label = decodeURIComponent(m[1]);
            var all = await self.fetchAllEntries(label);
            var chapters = all.map(function (en) {
                var alt = (en.link || []).filter(function (l) { return l.rel === "alternate"; })[0];
                return { name: (en.title && en.title.$t) || "", path: self.prefix + (alt ? alt.href.replace(self.site, "").replace(/^\/+/, "") : ""), releaseTime: en.published && en.published.$t };
            });
            chapters.sort(function (a, b) { return (b.releaseTime || "").localeCompare(a.releaseTime || ""); });
            return {
                path: path, name: label,
                cover: coverUrl(all[0] && all[0]["media$thumbnail"] && all[0]["media$thumbnail"].url),
                summary: void 0, status: novelStatus.NovelStatus.Ongoing, chapters: chapters
            };
        })();
    },
    parseChapter: function (path) {
        var self = this;
        return (async function () {
            var url = self.abs(path);
            var resp = await fetchLib.fetchApi(url);
            var html = await resp.text();
            perr.checkResponse(resp, { notFoundCode: perr.PluginError.NotFound });
            perr.assertNoChallenge(html, self.site, url);
            var body = grabBody(html) || html;
            var content;
            try { content = sanitizeBody(body, self.site); }
            catch (e) { content = sanitizeBody(html, self.site); }
            if (!content) throw perr.createPluginError(perr.PluginError.EmptyContent, { url: url });
            return content;
        })();
    },
    search: function (query) {
        var self = this;
        return this.getLabels().then(function (labels) {
            var q = (query || "").toLowerCase();
            return labels.filter(function (x) { return x.label.toLowerCase().indexOf(q) !== -1; })
                .slice(0, OFF)
                .map(function (x) { return { name: x.label, cover: x.cover, path: self.prefix + "series/" + encodeURIComponent(x.label) }; });
        });
    }
};

// ---------- source: Sakura (HTML scrape, fetchApi then webview fallback) ----------
// Obfuscated content-wrapper class the site uses around the real chapter body (not a typo).
var sakura = {
    id: "sakura",
    prefix: "sakura/",
    site: "https://sakuranovel.id",
    chapterSelectors: [".tldariinggrissendiribrojangancopy .entry-content", ".entry-content"],
    promo: "Baca novel lain di sakuranovel",
    abs: function (path) { return path.indexOf("http") === 0 ? path : this.site + "/" + path.replace(/^\/+/, ""); },
    fetchHtml: function (url) {
        function viaWebview() {
            if (typeof fetchLib.fetchViaWebview !== "function") {
                throw perr.createPluginError(perr.PluginError.Captcha, { url: url });
            }
            return fetchLib.fetchViaWebview(url, { timeoutMs: 20000, settleMs: 800 }).then(function (wvRes) {
                if (wvRes && wvRes.ok && wvRes.html) return { ok: true, html: wvRes.html, url: url };
                throw perr.createPluginError(perr.PluginError.Captcha, { url: url });
            });
        }
        // fetchApi first; on 403/challenge/network error fall back to the hidden webview (runs CF JS).
        return fetchLib.fetchApi(url).then(function (resp) {
            if (resp.ok && resp.status !== 403) return resp.text();
            throw new Error("__fallback__");
        }).then(function (html) {
            if (isChallenge(html)) throw new Error("__fallback__");
            return { ok: true, html: html, url: url };
        }).catch(function () {
            return viaWebview();
        });
    },
    parseNovels: function ($) {
        var prefix = this.prefix, site = this.site, novels = [];
        $(".flexbox2-item").each(function (i, el) {
            var name = $(el).find(".flexbox2-title span").first().text().trim();
            var cover = $(el).find("img").attr("src");
            var url = $(el).find(".flexbox2-content > a").attr("href");
            if (!url) return;
            novels.push({ name: name, cover: cover, path: prefix + url.replace(site, "").replace(/^\/+/, "") });
        });
        return novels;
    },
    list: function (page, ctx) {
        var self = this;
        return (async function () {
            page = Math.max(1, page || 1);
            ctx = ctx || {};
            var sort = ctx.showLatestNovels ? "update" : ((ctx.filters && ctx.filters.sort && ctx.filters.sort.value) || "rating");
            var link = self.site + "/advanced-search/page/" + page + "/?title&author&yearx";
            var f = ctx.filters || {};
            link += "&status=" + ((f.status && f.status.value) || "");
            link += "&type=" + ((f.type && String(f.type.value).replace(/ /g, "+")) || "");
            link += "&order=" + sort;
            if (f.lang && f.lang.value && f.lang.value.length) link += f.lang.value.map(function (v) { return "&country[]=" + encodeURIComponent(v); }).join("");
            if (f.genre && f.genre.value && f.genre.value.length) link += f.genre.value.map(function (v) { return "&genre[]=" + encodeURIComponent(v); }).join("");
            var res = await self.fetchHtml(link);
            return self.parseNovels(parseHTML(res.html));
        })();
    },
    parseNovel: function (path) {
        var self = this;
        return (async function () {
            var res = await self.fetchHtml(self.abs(path));
            var $ = parseHTML(res.html);
            $(".series-synops div").remove();
            var novel = {
                path: path, name: $(".series-title h2").text().trim() || "Untitled",
                cover: $(".series-thumb img").attr("src"), author: $(".series-infolist > li b:contains('Author') +").text().trim(),
                status: $(".status").text().trim(), summary: $(".series-synops").text().trim(), chapters: []
            };
            novel.genres = $(".series-genres").children("a").map(function (i, el) { return $(el).text(); }).toArray().join(",");
            var imageTitle = novel.cover ? novel.cover.split("/").pop().split("-").join(" ").split(".")[0] : "";
            var chapterTitle = novel.name.replace(/\(LN\)|\(WN\)/g, "").split(",")[0].trim();
            var chapter = [];
            var prefix = self.prefix, site = self.site;
            $(".series-flexright li").each(function (i, el) {
                var chapterName = $(el).find("a span").first().text()
                    .replace(chapterTitle, "").replace(imageTitle, "")
                    .replace(/Bahasa Indonesia/g, "").replace(/\s+/g, " ").trim();
                var releaseDate = $(el).find(".date").text().trim().split("/").map(function (x) { return Number(x); });
                var chapterUrl = $(el).find("a").attr("href");
                if (!chapterUrl) return;
                chapter.push({ name: chapterName, releaseTime: new Date(releaseDate[2], releaseDate[1], releaseDate[0]).toISOString(), path: prefix + chapterUrl.replace(site, "").replace(/^\/+/, "") });
            });
            novel.chapters = chapter.reverse();
            return novel;
        })();
    },
    parseChapter: function (path) {
        var self = this;
        return (async function () {
            var url = self.abs(path);
            var res = await self.fetchHtml(url);
            var $ = parseHTML(res.html);
            $("script, style, ins, noscript").remove();
            var content = null, i, selector;
            for (i = 0; i < self.chapterSelectors.length; i++) {
                selector = self.chapterSelectors[i];
                content = $(selector).first();
                if (content.length && content.text().trim()) break;
                content = null;
            }
            if (content) {
                content.find("p:contains('" + self.promo + "')").remove();
                var chapterText = sanitizeBody(content.html() || "", self.site + "/");
                if (chapterText.trim()) return chapterText;
            }
            var paragraphs = $("p.ds-markdown-paragraph").map(function (i, el) {
                var para = $(el);
                if (para.text().indexOf(self.promo) !== -1) return "";
                return para.toString();
            }).get().join("");
            if (paragraphs.trim()) return sanitizeBody(paragraphs, self.site + "/");
            throw perr.createPluginError(perr.PluginError.EmptyContent, { url: url });
        })();
    },
    search: function (query, page) {
        var self = this;
        return (async function () {
            page = Math.max(1, page || 1);
            var link = self.site + "/page/" + page + "/?s=" + encodeURIComponent((query || "").trim());
            var res = await self.fetchHtml(link);
            return self.parseNovels(parseHTML(res.html));
        })();
    }
};

// ---------- source: Kaori (Blogger feed, big catalog: quick cover from recent feed) ----------
var kaori = {
    id: "kaori",
    prefix: "kaori/",
    site: "https://kaoritranslation.blogspot.com",
    labelCache: null,
    abs: function (path) { return path.indexOf("http") === 0 ? path : this.site + "/" + path.replace(/^\/+/, ""); },
    fetchJson: function (url) {
        return fetchLib.fetchApi(url).then(function (resp) {
            return resp.text().then(function (text) {
                perr.checkResponse(resp, { notFoundCode: perr.PluginError.NotFound });
                try { return JSON.parse(text); }
                catch (e) { throw perr.createPluginError(perr.PluginError.InvalidResponse, { url: url, message: "not json: " + ((e && e.message) || "") }); }
            });
        });
    },
    // 342 labels: per-label cover scan is 342 requests — run them in parallel
    // batches (10 at a time) so the list loads fast, and cache per session.
    getLabels: function () {
        var self = this;
        if (this.labelCache) return this.labelCache;
        return this.labelCache = this.fetchJson(this.site + "/feeds/posts/default?alt=json&max-results=1").then(function (top) {
            var labels = [];
            ((top && top.feed && top.feed.category) || []).forEach(function (c) {
                var g = c && c.term;
                if (g && !META_LABELS[g]) labels.push(g);
            });
            var CONC = 10;
            function batch(items) {
                if (!items.length) return Promise.resolve([]);
                var run = items.slice(0, CONC);
                var rest = items.slice(CONC);
                return Promise.all(run.map(function (l) {
                    return self.fetchJson(self.site + "/feeds/posts/default/-/" + encodeURIComponent(l) + "?alt=json&max-results=5")
                        .then(function (lf) {
                            var entries = entriesOf(lf);
                            var thumb;
                            entries.forEach(function (e) { if (!thumb && e && e["media$thumbnail"] && e["media$thumbnail"].url) thumb = e["media$thumbnail"].url; });
                            return { label: l, cover: coverUrl(thumb), updated: (entries[0] && entries[0].published && entries[0].published.$t) || "" };
                        })
                        .catch(function () { return { label: l, cover: void 0, updated: "" }; });
                })).then(function (got) {
                    return batch(rest).then(function (more) { return got.concat(more); });
                });
            }
            return batch(labels);
        });
    },
    fetchAllEntries: function (label) { return kaito.fetchAllEntries.call({ site: this.site, fetchJson: this.fetchJson }, label); },
    list: function (page, ctx) {
        var self = this;
        return this.getLabels().then(function (list) {
            list.sort(function (a, b) { return (a.label || "").localeCompare(b.label || ""); });
            var off = OFF * (page - 1);
            return list.slice(off, off + OFF).map(function (x) { return { name: x.label, cover: x.cover, path: self.prefix + "series/" + encodeURIComponent(x.label) }; });
        });
    },
    parseNovel: function (path) {
        var self = this;
        return (async function () {
            var m = path.match(/^series\/(.+)$/);
            if (!m) throw perr.createPluginError(perr.PluginError.InvalidResponse, { url: path });
            var label = decodeURIComponent(m[1]);
            var all = await self.fetchAllEntries(label);
            var chapters = all.map(function (en) {
                var alt = (en.link || []).filter(function (l) { return l.rel === "alternate"; })[0];
                return { name: (en.title && en.title.$t) || "", path: self.prefix + (alt ? alt.href.replace(self.site, "").replace(/^\/+/, "") : ""), releaseTime: en.published && en.published.$t };
            });
            chapters.sort(function (a, b) { return (b.releaseTime || "").localeCompare(a.releaseTime || ""); });
            // strip trailing [LN]/[WN]/[ENG] tags kept in labels for sorting/URLs
            var disp = label.replace(/\s*\[(?:LN|WN|ENG)\][^]*$/i, "") || label;
            return {
                path: path, name: disp,
                cover: coverUrl(all[0] && all[0]["media$thumbnail"] && all[0]["media$thumbnail"].url),
                summary: void 0, status: novelStatus.NovelStatus.Ongoing, chapters: chapters
            };
        })();
    },
    parseChapter: function (path) {
        var self = this;
        return (async function () {
            var url = self.abs(path);
            var resp = await fetchLib.fetchApi(url);
            var html = await resp.text();
            perr.checkResponse(resp, { notFoundCode: perr.PluginError.NotFound });
            perr.assertNoChallenge(html, self.site, url);
            var body = grabBody(html) || html;
            var content;
            try { content = sanitizeBody(body, self.site); }
            catch (e) { content = sanitizeBody(html, self.site); }
            if (!content) throw perr.createPluginError(perr.PluginError.EmptyContent, { url: url });
            return content;
        })();
    },
    search: function (query) {
        var self = this;
        return this.getLabels().then(function (list) {
            var q = (query || "").toLowerCase();
            return list.filter(function (x) { return x.label.toLowerCase().indexOf(q) !== -1; })
                .slice(0, OFF)
                .map(function (x) { return { name: x.label, cover: x.cover, path: self.prefix + "series/" + encodeURIComponent(x.label) }; });
        });
    }
};

// ---------- dispatcher ----------
var SOURCES = [kaito, sakura, kaori];
// new paths carry a source prefix ("kaito/..." or "sakura/..."); legacy saved
// paths ("series/..." or "/2025/04/....html") are Kaito and keep working.
function pick(path) {
    for (var i = 0; i < SOURCES.length; i++) {
        var p = SOURCES[i].prefix;
        if (path.indexOf(p) === 0) return { source: SOURCES[i], rest: path.slice(p.length) };
    }
    return { source: kaito, rest: path };
}

function MultiNovel() {
    this.id = "zerokaito";
    this.name = "Novindo Multi-Source";
    this.icon = "src/id/zerokaito/icon.png";
    this.site = "https://zerokaito.blogspot.com/";
    this.version = "1.2.3";
    this.filters = {
        sumber: {
            value: "", label: "Sumber",
            options: [
                { label: "Semua", value: "" },
                { label: "Kaito", value: "kaito" },
                { label: "Sakura", value: "sakura" },
                { label: "Kaori", value: "kaori" },
            ],
            type: filters.FilterTypes.Picker,
        },
        seri: { label: "Seri (Kaito)", value: "", type: filters.FilterTypes.TextInput },
        status: {
            value: "", label: "Status (Sakura)",
            options: [
                { label: "All", value: "" },
                { label: "Ongoing", value: "ongoing" },
                { label: "Completed", value: "completed" },
            ],
            type: filters.FilterTypes.Picker,
        },
        type: {
            value: "", label: "Type (Sakura)",
            options: [
                { label: "All", value: "" },
                { label: "Web Novel", value: "Web Novel" },
                { label: "Light Novel", value: "Light Novel" },
            ],
            type: filters.FilterTypes.Picker,
        },
        sort: {
            value: "rating", label: "Order By (Sakura)",
            options: [
                { label: "A-Z", value: "title" },
                { label: "Z-A", value: "titlereverse" },
                { label: "Latest Update", value: "update" },
                { label: "Latest Added", value: "latest" },
                { label: "Popular", value: "popular" },
                { label: "Rating", value: "rating" },
            ],
            type: filters.FilterTypes.Picker,
        },
        lang: {
            value: ["china", "jepang", "korea"], label: "Country (Sakura)",
            options: [
                { label: "China", value: "china" },
                { label: "Jepang", value: "jepang" },
                { label: "Korea", value: "korea" },
            ],
            type: filters.FilterTypes.CheckboxGroup,
        },
        genre: {
            value: [], label: "Genres (Sakura)",
            options: [
                { label: "Action", value: "action" }, { label: "Adult", value: "adult" },
                { label: "Adventure", value: "adventure" }, { label: "Comedy", value: "comedy" },
                { label: "Drama", value: "drama" }, { label: "Ecchi", value: "ecchi" },
                { label: "Fantasy", value: "fantasy" }, { label: "Harem", value: "harem" },
                { label: "Martial Arts", value: "martial-arts" }, { label: "Romance", value: "romance" },
                { label: "School Life", value: "school-life" }, { label: "Shounen", value: "shounen" },
                { label: "Slice of Life", value: "slice-of-life" }, { label: "Tragedy", value: "tragedy" },
            ],
            type: filters.FilterTypes.CheckboxGroup,
        },
    };
    this.sources = SOURCES;
    this.resolveUrl = function (path, isNovel) {
        var hit = pick(path);
        return hit.source.abs(hit.rest);
    };
}

MultiNovel.prototype.popularNovels = function (page, ctx) {
    var self = this;
    return (async function () {
        page = Math.max(1, page || 1);
        ctx = ctx || {};
        var src = (ctx.filters && ctx.filters.sumber && ctx.filters.sumber.value) || "";
        var items = [];
        for (var i = 0; i < self.sources.length; i++) {
            var s = self.sources[i];
            if (src && src !== s.id) continue;
            try { items = items.concat(await s.list(page, ctx)); }
            catch (e) { /* one source down must not kill the rest */ }
        }
        return items;
    })();
};
MultiNovel.prototype.parseNovel = function (path) {
    var hit = pick(path);
    return hit.source.parseNovel(hit.rest);
};
MultiNovel.prototype.parseChapter = function (path) {
    var hit = pick(path);
    return hit.source.parseChapter(hit.rest);
};
MultiNovel.prototype.searchNovels = function (query, page) {
    var self = this;
    return (async function () {
        page = Math.max(1, page || 1);
        var items = [];
        for (var i = 0; i < self.sources.length; i++) {
            try { items = items.concat(await self.sources[i].search(query, page)); }
            catch (e) { /* one source down must not kill the rest */ }
        }
        return items;
    })();
};

var plugin = new MultiNovel();
exports.default = plugin;
