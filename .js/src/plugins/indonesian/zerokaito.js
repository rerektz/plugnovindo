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
var Site = "https://zerokaito.blogspot.com";
var FEED = Site + "/feeds/posts/default";
var PER = 150;
var OFF = 24;
function KaitoNovel() {
    this.id = "zerokaito";
    this.name = "Kaito Novel";
    this.icon = "src/id/zerokaito/icon.png";
    this.site = Site + "/";
    this.version = "1.0.0";
    this.filters = { genre: { label: "Seri", value: "", type: filters.FilterTypes.TextInput } };
    this.resolveUrl = function (path) { return path.indexOf("http") === 0 ? path : Site + "/" + path.replace(/^\/+/, ""); };
}
KaitoNovel.prototype.fetchJson = function (url) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var resp, text;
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
                    catch (e) { throw perr.createPluginError(perr.PluginError.InvalidResponse, { url: url }); }
                    return [2];
            }
        });
    });
};
KaitoNovel.prototype.getLabels = function () {
    var self = this;
    return this.labelCache || (this.labelCache = Promise.all([
        FEED + "?alt=json&max-results=" + PER + "&start-index=1",
        FEED + "?alt=json&max-results=" + PER + "&start-index=" + (PER + 1)
    ].map(function (u) { return self.fetchJson(u); })).then(function (feeds) {
        var map = {};
        feeds.forEach(function (f) {
            (f.feed.entry || []).forEach(function (en) {
                var thumb = en["media$thumbnail"] && en["media$thumbnail"].url;
                (en.category || []).forEach(function (cat) {
                    var g = cat.term;
                    if (g && !map[g]) map[g] = {
                        label: g,
                        cover: thumb,
                        updated: en.published && en.published.$t
                    };
                });
            });
        });
        return Object.keys(map).map(function (k) { return map[k]; });
    }).catch(function (e) { self.labelCache = void 0; throw e; }));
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
                    genre = (((ctx && ctx.filters && ctx.filters.genre && ctx.filters.genre.value) || "").toLowerCase());
                    if (genre) list = list.filter(function (x) { return x.label.toLowerCase().indexOf(genre) !== -1; });
                    list.sort(function (a, b) { return (b.updated || "").localeCompare(a.updated || ""); });
                    off = OFF * (p - 1);
                    return [2, list.slice(off, off + OFF).map(function (x) {
                        return { name: x.label, cover: x.cover, path: "series/" + encodeURIComponent(x.label), lastUpdated: x.updated };
                    })];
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
                    chapters = (feed.feed.entry || []).map(function (en) {
                        var alt = (en.link || []).filter(function (l) { return l.rel === "alternate"; })[0];
                        return {
                            name: en.title && en.title.$t,
                            path: alt ? alt.href.replace(Site, "") : "",
                            releaseTime: en.published && en.published.$t
                        };
                    });
                    chapters.sort(function (a, b) { return (b.releaseTime || "").localeCompare(a.releaseTime || ""); });
                    return [2, {
                        path: path,
                        name: label,
                        cover: (feed.feed.entry && feed.feed.entry[0] && feed.feed.entry[0]["media$thumbnail"] && feed.feed.entry[0]["media$thumbnail"].url) || void 0,
                        summary: void 0,
                        status: novelStatus.NovelStatus.Ongoing,
                        chapters: chapters
                    }];
            }
        });
    });
};
KaitoNovel.prototype.parseChapter = function (path) {
    var self = this;
    return __awaiter(this, void 0, void 0, function () {
        var url, resp, html, body, content;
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
                    body = (html.match(/<div[^>]+(?:class|id)=["'][^"']*(?:post-body|entry-content)[^"']*["'][^>]*>([\s\S]*?)(?:<div[^>]*class=["'][^"']*post-footer|<div[^>]*id=["']comments)/i) || [])[1];
                    content = sanitize.sanitizeHtml(body || html, { baseUrl: Site });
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
                    return [2, list.slice(off, off + OFF).map(function (x) {
                        return { name: x.label, cover: x.cover, path: "series/" + encodeURIComponent(x.label) };
                    })];
            }
        });
    });
};
var plugin = new KaitoNovel();
exports.default = plugin;
