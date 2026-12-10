# Jilan Reels — sounds and music (Add sound, web 1.9.13)

Jilan Reels ships **no music files**. Sounds come from three places:

1. **Jilan Reels sounds** — the original sound of videos/photo posts people posted in Jilan Reels
   (the same "Use this sound" feature as before). The person who posted it is responsible for it
   (Community Guidelines).
2. **From my phone** — a user picks an audio file on their own phone; a 15–60 s part is cut on the
   phone and uploaded to the app's Cloudinary account as that user's post sound. The picker tells the
   user to use only music they have the right to use.
3. **Free music (via Audius)** — browse/search/stream tracks from the Audius public API
   (https://api.audius.co, no API key, every request carries `app_name=JilanReels`).
   - Audio is **streamed from Audius** (`/v1/tracks/{id}/stream`), never downloaded and re-uploaded by
     Jilan Reels. A post only stores the Audius track id, start second and length inside its `fx` data
     (`{"v":1,"au":"<id>","as":<start>,"md":<length>}`) and the name "Title - Artist (Audius)".
   - Audius **API Terms** (last updated 2 July 2025): https://marcus.audius.co/documents/ApiTerms.pdf
     — grants a limited, revocable licence to use the API in apps; requires giving app users the Audius
     Privacy Policy and API Terms (linked under the Free music list); only session caching of content
     is allowed, so **Audius songs are never kept in "Save offline"**; no scraping, no AI training.
   - Audius **Privacy Policy**: https://artist-coins.audius.co/documents/PrivacyPolicy.pdf
   - Use of tracks through the API is governed by the artist's own Audius settings and the Audius
     **Open Music License** (Audius blog, 7 Jul 2025: https://blog.audius.co/posts/audius-terms-of-service-update).
     Tracks are API-accessible unless the artist opts out; artists can remove them at any time —
     then the post simply has no sound (no crash).
   - Only tracks the API marks streamable, not gated (`stream_conditions`), not deleted, ≥10 s.
     A filter hides titles/tags/artists with war, militant or political words and the app's
     adult-word list (Dr Asif's rule: no siyasi content). The filter cannot be perfect; Audius handles
     copyright (DMCA) for what its users upload.
   - Credit line in the app: "Free music via Audius. Songs belong to their artists." and "via Audius"
     on every track row.

No copyrighted film songs are uploaded by Jilan Reels.
