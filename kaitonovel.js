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
var sanitize = require("@libs/sanitize");
var novelStatus = require("@libs/novelStatus");
var filters = require("@libs/filterInputs");
var perr = require("@libs/pluginError");
var FEED = "https://zerokaito.blogspot.com/feeds/posts/default";
var SITE = "https://zerokaito.blogspot.com";
var PER = 150;
var OFF = 24;
var META_LABELS = { "Tamat": 1, "English": 1, "Lanjut": 1, "Short Story": 1 };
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
function KaitoNovel() {
    this.id = "zerokaito";
    this.name = "Kaito Novel";
    this.icon = "src/id/zerokaito/icon.png";
    this.site = SITE + "/";
    this.version = "1.0.1";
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
        var urls = [];
        for (var s = 1; s <= PER + 1; s += PER) urls.push(FEED + "?alt=json&max-results=" + PER + "&start-index=" + s);
        return Promise.all(urls.map(function (u) { return self.fetchJson(u); })).then(function (feeds) {
            var map = {};
            var top = feeds[0] && feeds[0].feed && feeds[0].feed.category || [];
            top.forEach(function (cat) {
                var g = cat && cat.term;
                if (g && !META_LABELS[g] && !map[g]) map[g] = { label: g, cover: void 0, updated: "" };
            });
            feeds.forEach(function (f) {
                entriesOf(f).forEach(function (en) {
                    var thumb = en["media$thumbnail"] && en["media$thumbnail"].url;
                    var published = en.published && en.published.$t;
                    (en.category || []).forEach(function (cat) {
                        var g = cat && cat.term;
                        if (g && map[g]) {
                            if (!map[g].cover && thumb) map[g].cover = thumb;
                            if (!map[g].updated || (published || "") > map[g].updated) map[g].updated = published;
                        }
                    });
                });
            });
            Object.keys(map).forEach(function (k) { map[k].cover = coverUrl(map[k].cover); });
            return Object.keys(map).map(function (k) { return map[k]; });
        }).catch(function (e) { self.labelCache = void 0; throw e; });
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
KaitoNovel.prototype.parseNovel = function (path) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var m, label, url, feed, chapters;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    m = path.match(/^series\/(.+)$/);
                    if (!m) throw perr.createPluginError(perr.PluginError.InvalidResponse, { url: path });
                    label = decodeURIComponent(m[1]);
                    url = FEED + "/-/" + encodeURIComponent(label) + "?alt=json&max-results=500";
                    return [4, this.fetchJson(url)];
                case 1:
                    feed = _a.sent();
                    chapters = entriesOf(feed).map(function (en) {
                        var alt = (en.link || []).filter(function (l) { return l.rel === "alternate"; })[0];
                        return { name: (en.title && en.title.$t) || "", path: alt ? alt.href.replace(SITE, "") : "", releaseTime: en.published && en.published.$t };
                    });
                    chapters.sort(function (a, b) { return (b.releaseTime || "").localeCompare(a.releaseTime || ""); });
                    return [2, {
                        path: path, name: label,
                        cover: coverUrl(entriesOf(feed)[0] && entriesOf(feed)[0]["media$thumbnail"] && entriesOf(feed)[0]["media$thumbnail"].url),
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
                    try { content = sanitize.sanitizeHtml(body, { baseUrl: SITE }); }
                    catch (e) { content = sanitize.sanitizeHtml(html, { baseUrl: SITE }); }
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
