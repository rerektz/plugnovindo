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
var FEED = "https://zerokaito.blogspot.com/feeds/posts/default";
var SITE = "https://zerokaito.blogspot.com";
var OFF = 24;
var META_LABELS = { "Tamat": 1, "English": 1, "Lanjut": 1, "Short Story": 1 };
function entriesOf(feed) {
    var e = feed && feed.feed ? feed.feed.entry : null;
    if (!e) return [];
    return Array.isArray(e) ? e : [e];
}
function coverUrl(u) {
    if (!u) return void 0;
    // rewrite Blogger thumbnail size token
    var r = u.replace(/\/s\d+(-w\d+)?(-h\d+)?(-c)?\//, "/w600-h800/");
    // if the filename looks like a chapter illustration (not a series cover),
    // return undefined so the app falls back to the default cover
    if (/\/(chapter|prolog|epilog|ilustrasi|kata[_\s]penutup|cover|illustr?)[-_\s]/i.test(r)) return void 0;
    return r;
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
function KaitoNovel() {
    this.id = "zerokaito";
    this.name = "Kaito Novel";
    this.icon = "src/id/zerokaito/icon.png";
    this.site = SITE + "/";
    this.version = "1.1.5";
    this.filters = { genre: { label: "Seri", value: "", type: filters.FilterTypes.TextInput } };
    this.resolveUrl = function (path) { return path.indexOf("http") === 0 ? path : SITE + "/" + path.replace(/^\/+/, ""); };
}
KaitoNovel.prototype.fetchJson = function (url) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var resp, text, err;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0: return [4, fetchLib.fetchApi(url)];
                case 1:
                    resp = _a.sent();
                    return [4, resp.text()];
                case 2:
                    text = _a.sent();
                    perr.checkResponse(resp, { notFoundCode: perr.PluginError.NotFound });
                    try { return [2, JSON.parse(text)]; }
                    catch (e) { throw perr.createPluginError(perr.PluginError.InvalidResponse, { url: url, message: "not json: ".concat((e && e.message) || "") }); }
                    return [2];
            }
        });
    });
};
KaitoNovel.prototype.getLabels = function () {
    var self = this;
    return this.labelCache || (this.labelCache = (function () {
        return self.fetchJson(FEED + "?alt=json&max-results=1").then(function (top) {
            var cats = top && top.feed && top.feed.category || [];
            var labels = [];
            cats.forEach(function (cat) {
                var g = cat && cat.term;
                if (g && !META_LABELS[g]) labels.push(g);
            });
            return Promise.all(labels.map(function (g) {
                return self.fetchJson(FEED + "/-/" + encodeURIComponent(g) + "?alt=json&max-results=15").then(function (lf) {
                    var list = entriesOf(lf);
                    var first = list[0];
                    var thumb = void 0;
                    // latest post may be text-only; scan the page for the first post with a thumbnail
                    list.forEach(function (e) { if (!thumb && e && e["media$thumbnail"] && e["media$thumbnail"].url) thumb = e["media$thumbnail"].url; });
                    return { label: g, cover: coverUrl(thumb), updated: (first && first.published && first.published.$t) || "" };
                });
            }));
        });
    })());
};
KaitoNovel.prototype.popularNovels = function (page, ctx) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var p, list, genre, off;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    p = Math.max(1, page || 1);
                    return [4, this.getLabels()];
                case 1:
                    list = _a.sent();
                    genre = ((ctx && ctx.filters && ctx.filters.genre && ctx.filters.genre.value) || "").toLowerCase();
                    if (genre) list = list.filter(function (x) { return x.label.toLowerCase().indexOf(genre) !== -1; });
                    list.sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); });
                    off = OFF * (p - 1);
                    return [2, list.slice(off, off + OFF).map(function (x) { return { name: x.label, cover: x.cover, path: "series/" + encodeURIComponent(x.label) }; })];
            }
        });
    });
};
KaitoNovel.prototype.fetchAllEntries = function (label) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var all, s, feed, chunk, total, hasNext, ids;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    all = [];
                    s = 1;
                    total = Infinity;
                    hasNext = true;
                    ids = {};
                    _a.label = 1;
                case 1:
                    if (!(s <= total)) return [3, 4];
                    return [4, self.fetchJson(FEED + "/-/" + encodeURIComponent(label) + "?alt=json&max-results=15&start-index=" + s)];
                case 2:
                    feed = _a.sent();
                    chunk = entriesOf(feed);
                    if (chunk.length === 0) return [3, 4];
                    total = (feed.feed && feed.feed.openSearch$totalResults && Number(feed.feed.openSearch$totalResults.$t)) || s + chunk.length - 1;
                    chunk.forEach(function (e) { if (e && e.id && e.id.$t) { if (!ids[e.id.$t]) { ids[e.id.$t] = 1; all.push(e); } } });
                    // Blogger pages reflow (13-15 posts), so a pure start-index cursor skips entries in shrunken pages
                    // (the feed's own rel=next is arithmetic and skips the same ones). Overlap by 2 and dedupe instead.
                    hasNext = (feed.feed && feed.feed.link || []).some(function (x) { return x.rel === "next"; });
                    s += hasNext ? 13 : 15;
                    return [3, 1];
                case 3: return [3, 1];
                case 4: return [2, all];
            }
        });
    });
};
KaitoNovel.prototype.parseNovel = function (path) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var m, label, all, chapters;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    m = path.match(/^series\/(.+)$/);
                    if (!m) throw perr.createPluginError(perr.PluginError.InvalidResponse, { url: path });
                    label = decodeURIComponent(m[1]);
                    return [4, this.fetchAllEntries(label)];
                case 1:
                    all = _a.sent();
                    chapters = all.map(function (en) {
                        var alt = (en.link || []).filter(function (l) { return l.rel === "alternate"; })[0];
                        return { name: (en.title && en.title.$t) || "", path: alt ? alt.href.replace(SITE, "") : "", releaseTime: en.published && en.published.$t };
                    });
                    chapters.sort(function (a, b) { return (b.releaseTime || "").localeCompare(a.releaseTime || ""); });
                    return [2, {
                        path: path, name: label,
                        cover: coverUrl(all[0] && all[0]["media$thumbnail"] && all[0]["media$thumbnail"].url),
                        summary: void 0, status: novelStatus.NovelStatus.Ongoing, chapters: chapters
                    }];
            }
        });
    });
};
KaitoNovel.prototype.parseChapter = function (path) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var url, resp, html, body, content, err_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    url = this.resolveUrl(path);
                    return [4, fetchLib.fetchApi(url)];
                case 1:
                    resp = _a.sent();
                    return [4, resp.text()];
                case 2:
                    html = _a.sent();
                    perr.checkResponse(resp, { notFoundCode: perr.PluginError.NotFound });
                    perr.assertNoChallenge(html, this.site, url);
                    body = grabBody(html) || html;
                    try { content = sanitizeBody(body, SITE); }
                    catch (e) { content = sanitizeBody(html, SITE); }
                    if (!content) throw perr.createPluginError(perr.PluginError.EmptyContent, { url: url });
                    return [2, content];
            }
        });
    });
};
KaitoNovel.prototype.searchNovels = function (query, page) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var q, p, list, off;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    q = (query || "").toLowerCase();
                    p = Math.max(1, page || 1);
                    return [4, this.getLabels()];
                case 1:
                    list = _a.sent().filter(function (x) { return x.label.toLowerCase().indexOf(q) !== -1; });
                    off = OFF * (p - 1);
                    return [2, list.slice(off, off + OFF).map(function (x) { return { name: x.label, cover: x.cover, path: "series/" + encodeURIComponent(x.label) }; })];
            }
        });
    });
};
var plugin = new KaitoNovel();
exports.default = plugin;
