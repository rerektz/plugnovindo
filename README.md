# Kaito Plugins

Plugin Bahasa Indonesia untuk aplikasi pembaca novel, format V3 mengikuti struktur repo `rickyond/plugnovindo`.

## Isi

| id | nama | sumber | versi |
|----|------|--------|-------|
| `zerokaito` | Kaito Novel | https://zerokaito.blogspot.com/ | 1.0.0 |

## Struktur

```
.js/src/plugins/indonesian/<id>.js   # source plugin
public/static/src/id/<id>/icon.png   # ikon
.dist/plugins.min.json                # manifest
```

## Instalasi

Tambah entry ke manifest `plugins.min.json`:

```json
{"id":"zerokaito","name":"Kaito Novel","site":"https://zerokaito.blogspot.com/","lang":"Bahasa Indonesia","version":"1.0.0","url":"https://raw.githubusercontent.com/rerektz/kaito-plugins/main/.js/src/plugins/indonesian/zerokaito.js","iconUrl":"https://raw.githubusercontent.com/rerektz/kaito-plugins/main/public/static/src/id/zerokaito/icon.png"}
```

Sumber feed: `https://zerokaito.blogspot.com/feeds/posts/default?alt=json` (Blogger API).
