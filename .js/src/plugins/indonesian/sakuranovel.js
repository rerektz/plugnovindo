'use strict';
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function () { if (1 & t[0]) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function () { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (_) try {
            if (f = 1, y && (t = 2 & op[0] ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [2 & op[0], t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (6 === op[0] || 2 === op[0])) { _ = 0; continue; }
                    if (3 === op[0] && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (6 === op[0] && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    t[2] && _.ops.pop(); _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; }
        finally { f = t = 0; }
        if (5 & op[0]) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var fetchLib = require("@libs/fetch");
var parseHTML = require("cheerio").load;
var novelStatus = require("@libs/novelStatus");
var filters = require("@libs/filterInputs");
// Inline pluginError shim: LNReader provides @libs/pluginError, Tadami does not
// (its compat checker flags it unsupported and the plugin fails to load). Inline
// keeps both apps working; thrown errors keep message + numeric code.
var perr = (function () {
    var PluginError = { NotFound: 1, InvalidResponse: 2, EmptyContent: 3, Captcha: 4 };
    function createPluginError(code, info) {
        var e = new Error((info && info.message) || ("PluginError " + code));
        e.code = code;
        e.info = info || {};
        return e;
    }
    function checkResponse(resp, opts) {
        if (resp && !resp.ok) {
            throw createPluginError(resp.status === 404 ? ((opts && opts.notFoundCode) || PluginError.NotFound) : PluginError.InvalidResponse, { status: resp.status });
        }
    }
    function assertNoChallenge(html, site, url) {
        if (/just a moment|verify you are human|challenges\.cloudflare\.com/i.test(String(html || "").slice(0, 4000))) {
            throw createPluginError(PluginError.Captcha, { url: url, site: site });
        }
    }
    return { PluginError: PluginError, createPluginError: createPluginError, checkResponse: checkResponse, assertNoChallenge: assertNoChallenge };
})();

var SITE = "https://sakuranovel.id";
// Obfuscated content-wrapper class the site uses around the real chapter body (not a typo).
var CHAPTER_CONTENT_SELECTORS = [".tldariinggrissendiribrojangancopy .entry-content", ".entry-content"];
var PROMO_TEXT = "Baca novel lain di sakuranovel";

function isChallenge(html) {
    return !html || /just a moment|bot verif|cloudflare|enable javascript/i.test(html.slice(0, 2000));
}

function stripTags(html) {
    return html.replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&#\d+;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

// Minimal inner-HTML sanitizer: drop script/style/ads, keep images + text.
function sanitizeBody(html) {
    var $ = parseHTML(html);
    $("script, style, ins, noscript, iframe, form, [hidden]").remove();
    $("img").each(function () {
        var img = $(this), src = img.attr("src");
        if (!src) return;
        if (/^[a-z][a-z\d+.-]*:/i.test(src)) return;
        img.attr("src", new URL(src, SITE + "/").href);
    });
    $("*").each(function () {
        var el = this, attribs = el.attribs || {};
        for (var name in attribs) {
            if (/^on/i.test(name) || (name === "href" && /^javascript:/i.test(attribs[name]))) $(el).removeAttr(name);
        }
    });
    return $.html();
}

function SaKuRaNovel() {
    this.id = "sakura.id";
    this.name = "SakuraNovel";
    this.icon = "src/id/sakuranovel/icon.png";
    this.site = SITE + "/";
    this.version = "1.0.1";
    this.filters = {
        status: {
            value: "",
            label: "Status",
            options: [
                { label: "All", value: "" },
                { label: "Ongoing", value: "ongoing" },
                { label: "Completed", value: "completed" },
            ],
            type: filters.FilterTypes.Picker,
        },
        type: {
            value: "",
            label: "Type",
            options: [
                { label: "All", value: "" },
                { label: "Web Novel", value: "Web Novel" },
                { label: "Light Novel", value: "Light Novel" },
            ],
            type: filters.FilterTypes.Picker,
        },
        sort: {
            value: "rating",
            label: "Order By",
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
            value: ["china", "jepang", "korea"],
            label: "Country",
            options: [
                { label: "China", value: "china" },
                { label: "Jepang", value: "jepang" },
                { label: "Korea", value: "korea" },
            ],
            type: filters.FilterTypes.CheckboxGroup,
        },
        genre: {
            value: [],
            label: "Genres",
            options: [
                { label: "Action", value: "action" },
                { label: "Adult", value: "adult" },
                { label: "Adventure", value: "adventure" },
                { label: "Comedy", value: "comedy" },
                { label: "Drama", value: "drama" },
                { label: "Ecchi", value: "ecchi" },
                { label: "Fantasy", value: "fantasy" },
                { label: "Harem", value: "harem" },
                { label: "Martial Arts", value: "martial-arts" },
                { label: "Romance", value: "romance" },
                { label: "School Life", value: "school-life" },
                { label: "Shounen", value: "shounen" },
                { label: "Slice of Life", value: "slice-of-life" },
                { label: "Tragedy", value: "tragedy" },
            ],
            type: filters.FilterTypes.CheckboxGroup,
        },
    };
    this.resolveUrl = function (path, isNovel) { return path.indexOf("http") === 0 ? path : SITE + "/" + path.replace(/^\/+/, ""); };
}

// Fetch an HTML page: try fetchApi first, fall back to fetchViaWebview when the
// site answers Cloudflare (403/challenge/network error). Returns { ok, html, url }.
// Throws a structured PluginError when both paths fail.
SaKuRaNovel.prototype.fetchHtml = function (url) {
    function viaWebview() {
        if (typeof (fetchLib.fetchViaWebview) !== "function") {
            throw perr.createPluginError(perr.PluginError.Captcha, { url: url });
        }
        return fetchLib.fetchViaWebview(url, { timeoutMs: 20000, settleMs: 800 }).then(function (wvRes) {
            if (wvRes && wvRes.ok && wvRes.html) return { ok: true, html: wvRes.html, url: url };
            throw perr.createPluginError(perr.PluginError.Captcha, { url: url });
        });
    }
    return fetchLib.fetchApi(url).then(function (resp) {
        if (resp.ok && resp.status !== 403) return resp.text();
        throw new Error("__fallback__");
    }).then(function (html) {
        if (isChallenge(html)) throw new Error("__fallback__");
        return { ok: true, html: html, url: url };
    }).catch(function () {
        return viaWebview();
    });
};

SaKuRaNovel.prototype.parseNovels = function ($) {
    var site = SITE;
    var novels = [];
    $(".flexbox2-item").each(function (i, el) {
        var novelName = $(el).find(".flexbox2-title span").first().text().trim();
        var novelCover = $(el).find("img").attr("src");
        var novelUrl = $(el).find(".flexbox2-content > a").attr("href");
        if (!novelUrl) return;
        novels.push({ name: novelName, cover: novelCover, path: novelUrl.replace(site, "") });
    });
    return novels;
};

SaKuRaNovel.prototype.popularNovels = function (page, ctx) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var sort, link, res, $, items, f, k, i;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    page = Math.max(1, page || 1);
                    ctx = ctx || {};
                    sort = ctx.showLatestNovels ? "update" : ((ctx.filters && ctx.filters.sort && ctx.filters.sort.value) || "rating");
                    link = this.site + "advanced-search/page/" + page + "/?title&author&yearx";
                    f = ctx.filters || {};
                    link += "&status=" + ((f.status && f.status.value) || "");
                    link += "&type=" + ((f.type && String(f.type.value).replace(/ /g, "+")) || "");
                    link += "&order=" + sort;
                    if (f.lang && f.lang.value && f.lang.value.length) {
                        link += f.lang.value.map(function (v) { return "&country[]=" + encodeURIComponent(v); }).join("");
                    }
                    if (f.genre && f.genre.value && f.genre.value.length) {
                        link += f.genre.value.map(function (v) { return "&genre[]=" + encodeURIComponent(v); }).join("");
                    }
                    return [4, this.fetchHtml(link)];
                case 1:
                    res = _a.sent();
                    $ = parseHTML(res.html);
                    items = this.parseNovels($);
                    return [2, items];
            }
        });
    });
};

SaKuRaNovel.prototype.parseNovel = function (path) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var res, $, novel, imageTitle, chapterTitle, chapter, site;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4, this.fetchHtml(this.resolveUrl(path))];
                case 1:
                    res = _a.sent();
                    $ = parseHTML(res.html);
                    site = SITE;
                    $(".series-synops div").remove();
                    novel = {
                        path: path,
                        name: $(".series-title h2").text().trim() || "Untitled",
                        cover: $(".series-thumb img").attr("src"),
                        author: $(".series-infolist > li b:contains('Author') +").text().trim(),
                        status: $(".status").text().trim(),
                        summary: $(".series-synops").text().trim(),
                        chapters: [],
                    };
                    novel.genres = $(".series-genres").children("a").map(function (i, el) { return $(el).text(); }).toArray().join(",");
                    imageTitle = novel.cover ? novel.cover.split("/").pop().split("-").join(" ").split(".")[0] : "";
                    chapterTitle = novel.name.replace(/\(LN\)|\(WN\)/g, "").split(",")[0].trim();
                    chapter = [];
                    $(".series-flexright li").each(function (i, el) {
                        var chapterName = $(el).find("a span").first().text()
                            .replace(chapterTitle, "").replace(imageTitle, "")
                            .replace(/Bahasa Indonesia/g, "").replace(/\s+/g, " ").trim();
                        var releaseDate = $(el).find(".date").text().trim().split("/").map(function (x) { return Number(x); });
                        var chapterUrl = $(el).find("a").attr("href");
                        if (!chapterUrl) return;
                        chapter.push({
                            name: chapterName,
                            releaseTime: new Date(releaseDate[2], releaseDate[1], releaseDate[0]).toISOString(),
                            path: chapterUrl.replace(site, ""),
                        });
                    });
                    novel.chapters = chapter.reverse();
                    return [2, novel];
            }
        });
    });
};

SaKuRaNovel.prototype.parseChapter = function (path) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var url, res, $, content, i, selector, chapterText, paragraphs;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    url = this.resolveUrl(path);
                    return [4, this.fetchHtml(url)];
                case 1:
                    res = _a.sent();
                    $ = parseHTML(res.html);
                    $("script, style, ins, noscript").remove();
                    content = null;
                    for (i = 0; i < CHAPTER_CONTENT_SELECTORS.length; i++) {
                        selector = CHAPTER_CONTENT_SELECTORS[i];
                        content = $(selector).first();
                        if (content.length && content.text().trim()) break;
                        content = null;
                    }
                    if (content) {
                        content.find("p:contains('" + PROMO_TEXT + "')").remove();
                        chapterText = sanitizeBody(content.html() || "");
                        if (chapterText.trim()) return [2, chapterText];
                    }
                    paragraphs = $("p.ds-markdown-paragraph").map(function (i, el) {
                        var para = $(el);
                        if (para.text().indexOf(PROMO_TEXT) !== -1) return "";
                        return para.toString();
                    }).get().join("");
                    if (paragraphs.trim()) return [2, sanitizeBody(paragraphs)];
                    throw perr.createPluginError(perr.PluginError.EmptyContent, { url: url });
                    return [2];
            }
        });
    });
};

SaKuRaNovel.prototype.searchNovels = function (query, page) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var link, res, $, items;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    page = Math.max(1, page || 1);
                    link = this.site + "page/" + page + "/?s=" + encodeURIComponent((query || "").trim());
                    return [4, this.fetchHtml(link)];
                case 1:
                    res = _a.sent();
                    $ = parseHTML(res.html);
                    items = this.parseNovels($);
                    return [2, items];
            }
        });
    });
};

var plugin = new SaKuRaNovel();
exports.default = plugin;
