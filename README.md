# IG_Who_Doesn-t_Follow_Back

[![CI](https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/actions/workflows/ci.yml/badge.svg)](https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/actions/workflows/ci.yml)

Lists the Instagram accounts you follow that don't follow you back.

**[Open the app](https://damon-chhun.github.io/IG_Who_Doesn-t_Follow_Back/)** —
runs entirely in your browser, from Instagram's official data export. No
upload, no login, no scraping, no credentials stored, and nothing that puts
your account at risk. The zip never leaves the tab.

## 1. Get your export

There is no API for this — Instagram's Basic Display API was retired in December
2024, and the Graph API doesn't expose your following list at all. The export is
the only sanctioned route.

**Ask for the small export.** Tick only *Followers and following* and you get a
~150 KB zip, usually ready within minutes. Ask for everything and you get every
photo and video you've ever posted — gigabytes, and often days of waiting.

The connections-only export is usually ready in **minutes**, and Instagram lets
you know by email and by in-app notification. A full export can take **days** —
and the app refuses to open it. The small export is what's recommended here
because it's fast, and because a multi-gigabyte file can't be opened in the app.

Call out the three settings that actually matter:

- **Some of your information** (not *All of your information*)
- **Followers and following**, under *Connections* — ticked, alone
- **Format: JSON** (not HTML)

### On iPhone or Android

1. Open Instagram and go to your **profile**, then tap **☰** (top right).
2. Tap **Accounts Center** — near the top, under *Meta*.
3. Tap **Your information and permissions**.
4. Tap **Download your information**.
5. Tap **Download or transfer information**.
6. Choose the **Instagram account** you want the data for, then tap **Next**.
7. Choose **Some of your information**. *(Not "All of your information" — that's
   the multi-gigabyte one.)*
8. Scroll to **Connections** and tick **Followers and following**. Leave every
   other box unticked, then tap **Next**.
9. Choose **Download to device**.
10. Set **Date range** to **All time** and **Format** to **JSON**. Media quality
    doesn't matter — a connections-only export contains no media.
11. Tap **Create files**. Instagram emails you when it's ready, usually within a
    few minutes for this small an export.
12. Open the email (or *Download your information* in the app), tap
    **Download**, and bring the `.zip` back here. Don't unzip it.

### On a computer

1. Go to **accountscenter.instagram.com** and sign in.
2. Click **Your information and permissions** → **Download your information**.
3. Click **Download or transfer information**, pick your account, **Next**.
4. Choose **Some of your information**.
5. Under **Connections**, tick **Followers and following** only. **Next**.
6. Choose **Download to device**, set **Date range: All time** and
   **Format: JSON**, then **Create files**.
7. When the email arrives, download the `.zip` and drop it on this page.

### If a label doesn't match

Instagram moves these menus around. If a label doesn't match, search your
Instagram settings for "Download your information" — that screen is the one you
want.

Also: Instagram's separate *"Transfer your information"* feature won't help
here. That's the photo-and-video transfer tool, and its destinations (Google
Photos, Dropbox, Koofr, Backblaze) have no concept of a follower list.

This same guide, with images, is built into the app itself — see the panel on
the idle screen or "See full instructions" from there.

## 2. Use the app

Drop the `.zip` onto [the app](https://damon-chhun.github.io/IG_Who_Doesn-t_Follow_Back/)
— or an unzipped folder, either works — and it renders the list of accounts you
follow that don't follow you back.

- **Fans toggle** — invert it, to see accounts that follow you that you don't
  follow back.
- **Search** filters the rendered list as you type.
- **Copy** the list to your clipboard, or **export** it as `.csv` — both respect
  the active filter and toggle.

Every run is independent. Nothing is stored, so there's no history of who
unfollowed you between runs — diff two saved exports if you want that.

## Legacy: `unfollowers.py`

Where this project started, before the app existed. It's kept in `legacy/` as
prior art, not maintained, and it under-reports on the current export format: it
reads usernames only from `string_list_data[].value`, but `following.json`
carries them in `title` — so it parses zero following entries and prints
`0 of 0` on a complete, valid export. Use the app above instead.

```bash
python3 legacy/unfollowers.py instagram-export.zip
```

Point it at the ZIP or an unzipped folder — either works. It finds the
connections files anywhere in the tree, so the exact layout doesn't matter.
Usernames go to stdout, one per line; the summary goes to stderr.

| Flag | Effect |
| --- | --- |
| `--links` | Print full profile URLs instead of bare usernames |
| `--fans` | Invert it: accounts that follow *you* that you don't follow back |

## Notes

- Accounts with many followers get them split across `followers_1.json`,
  `followers_2.json`, etc. All of them are merged.
- Pending follow requests and close-friends lists are ignored — only actual
  followers and following count.
