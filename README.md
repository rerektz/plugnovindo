# Plugins V3

Koleksi plugin Bahasa Indonesia untuk LNReader (format V3). Struktur & skema URL mengikuti konvensi umum agar kompatibel langsung.

## Daftar plugin

| id | nama | versi |
|----|------|-------|
| `zerokaito` | Kaito Novel | 1.0.0 |

## Struktur repo

```
.js/src/plugins/indonesian/<id>.js   # source plugin
public/static/src/id/<id>/icon.png   # ikon
.dist/plugins.min.json               # manifest
```

## Install ke LNReader

1. Buka LNReader → *Explore* → *Browse* → `+` (Add source).
2. Pilih **/Plugins/** → paste URL manifest di bawah.
3. Plugin muncul sebagai sumber novel (Bahasa Indonesia).

```text
https://raw.githubusercontent.com/rerektz/plugnovindo/plugins/v3.0.0/.dist/plugins.min.json
```

## Install ke Tadami (Aniyomi fork)

Tadami menempelkan `/plugins.min.json` ke URL repo, jadi salinan manifest juga
ditaruh di root branch. Tempel salah satu (URL file lengkap juga tetap jalan):

```text
https://raw.githubusercontent.com/rerektz/plugnovindo/plugins/v3.0.0
https://raw.githubusercontent.com/rerektz/plugnovindo/plugins/v3.0.0/plugins.min.json
```
