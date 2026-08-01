# IG_Who_Doesn-t_Follow_Back

[![CI](https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/actions/workflows/ci.yml/badge.svg)](https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/actions/workflows/ci.yml)

Lists the Instagram accounts you follow that don't follow you back.

The browser app is deployed from `main` to
<https://damon-chhun.github.io/IG_Who_Doesn-t_Follow_Back/>. It is still a
scaffold — the file picker and the parser land in later slices.

Works off Instagram's official data export, so there's no login, no scraping, no
credentials stored, and nothing that puts your account at risk. No dependencies
beyond Python 3.9+.

## 1. Get your data from Instagram

There is no API for this — Instagram's Basic Display API was retired in December
2024, and the Graph API doesn't expose your following list at all. The export is
the only sanctioned route.

**Ask for the small export.** Tick only *Followers and following* and you get a
~150 KB zip, usually ready within minutes. Ask for everything and you get every
photo and video you've ever posted — gigabytes, and often days of waiting.

### On iPhone or Android

1. Open Instagram, go to your **profile**, tap **☰** (top right)
2. Tap **Accounts Center** — near the top, under *Meta*
3. Tap **Your information and permissions**
4. Tap **Download your information**
5. Tap **Download or transfer information**
6. Pick the **Instagram account** you want the data for → **Next**
7. Choose **Some of your information** — *not* **All of your information**
8. Scroll to **Connections** and tick **Followers and following**. Leave every
   other box unticked → **Next**
9. Choose **Download to device**
10. Set **Date range** to **All time** and **Format** to **JSON** — not HTML.
    Media quality doesn't matter; this export contains no media
11. Tap **Create files**
12. When the email arrives, download the `.zip`. Don't unzip it

### On a computer

1. Go to **accountscenter.instagram.com** and sign in
2. **Your information and permissions** → **Download your information**
3. **Download or transfer information** → pick your account → **Next**
4. Choose **Some of your information**
5. Under **Connections**, tick **Followers and following** only → **Next**
6. **Download to device**, **Date range: All time**, **Format: JSON** →
   **Create files**
7. Download the `.zip` when the email arrives

### If a label doesn't match

Instagram moves these menus around between app versions. Search your Instagram
settings for **"Download your information"** — that screen is the one you want.

Also: Instagram's separate *"Transfer your information"* feature won't help
here. That's the photo-and-video transfer tool, and its destinations (Google
Photos, Dropbox, Koofr, Backblaze) have no concept of a follower list.

## 2. Run it

> **Retired, 2026-07-31.** The script now lives at `legacy/unfollowers.py` and is
> kept as prior art, not repaired. It under-reports against the current export
> format: it reads usernames only from `string_list_data[].value`, but
> `following.json` carries them in `title` — so it parses zero following entries
> and prints `0 of 0` on a complete, valid export. The replacement is a browser
> app in `web/`, built to the spec in `docs/spec-web-app.md`.

```bash
python3 legacy/unfollowers.py instagram-export.zip
```

Point it at the ZIP or an unzipped folder — either works. It finds the
connections files anywhere in the tree, so the exact layout doesn't matter.

```
eve
frank
zed

3 of 5 don't follow you back (4 followers, 5 following)
```

Usernames go to stdout, one per line; the summary goes to stderr. So you can
pipe the list without the summary getting in the way:

```bash
python3 legacy/unfollowers.py export.zip > not-following-back.txt
```

### Options

| Flag | Effect |
| --- | --- |
| `--links` | Print full profile URLs instead of bare usernames |
| `--fans` | Invert it: accounts that follow *you* that you don't follow back |

## Notes

- Accounts with many followers get them split across `followers_1.json`,
  `followers_2.json`, etc. All of them are merged.
- Pending follow requests and close-friends lists are ignored — only actual
  followers and following count.
- Every run is independent. Nothing is stored, so there's no history of who
  unfollowed you between runs. Diff two saved outputs if you want that.
