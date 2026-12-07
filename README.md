# Kaito Plugins (V3)

Koleksi plugin Bahasa Indonesia untuk LNReader (format V3). Struktur & skema URL mengikuti `rickyond/plugnovindo` agar kompatibel langsung.

## Daftar plugin

| id | nama | sumber | versi |
|----|------|--------|-------|
| `zerokaito` | Kaito Novel | https://zerokaito.blogspot.com/ | 1.0.0 |

## Struktur repo

```
.js/src/plugins/indonesian/<id>.js   # source plugin
public/static/src/id/<id>/icon.png   # ikon
.dist/plugins.min.json               # manifest
```

## Install ke LNReader

1. Buka LNReader → *Explore* → *Browse* → `+` (Add source).
2. Pilih **/Plugins/** → paste URL: `https://raw.githubusercontent.com/rerektz/plugnovindo/plugins/v3.0.0/.dist/plugins.min.json`
3. Plugin muncul sebagai sumber novel (bahasa Indonesia).

Atau pakai manifest langsung: `https://raw.githubusercontent.com/rerektz/plugnovindo/plugins/v3.0.0/.dist/plugins.min.json`

## Endpoint sumber

- Feed: `https://zerokaito.blogspot.com/feeds/posts/default?alt=json`
- Feed per seri (label): `https://zerokaito.blogspot.com/feeds/posts/default/-/<label>?alt=json&max-results=500`
- Konten per chapter: halaman HTML-nya diambil bagian `post-body` (balanced div).

**Batas:** ikon belum di-upload ke folder `public/static/src/id/zerokaito/` — tambahkan sebelum di-asset (bisa paksa pakai link gambar blog).
