# Bihar Local Cricket Scoring

Bihar ke local cricket ke liye free live scoring website.
**Founder & Owner: Affan Ansari, Gaya (Bihar).** Sab kuch abhi FREE hai.

## Ismein kya hai
- Account email code se verify hota hai, tabhi Player ID (BLCS-XXXX) banti hai
- Bina Player ID koi khiladi match/team mein add nahi hota
- Match/team mein add karne par khiladi ke email par OTP jata hai, woh approve kare tabhi judta hai
- Player ke left/right hand, role, bowling style ke option
- Normal Match aur Tournament alag-alag (points table, NRR, knockout stage, Man of the Series)
- Scoring screen photo jaisi: bada score (chhota-bada ho sakta hai), dono batsman, bowler figures,
  over ki balls gol gharon mein, neeche pad 0 1 2 UNDO / 3 4 FOUR 6 SIX OUT / Wide No Ball Bye Leg Bye
- Bol kar score karo (chauka, chhakka, wicket, wide…) — mic browser par nirbhar hai
- Match ke apne rules: Bye hai/nahi, No-Ball run hai/nahi, Free Hit hai/nahi, Wide run hai/nahi
- Live link share karo, dusre bina account ke live score dekhein (apne aap update)
- Match khatam hote hi automatic Man of the Match, tournament par Man of the Series
- Har khiladi ki profile par poora career record (match, run, 4s, 6s, shatak, strike rate, MOTM/MOTS)
- Match banate waqt ground, tareekh-samay aur toss ke teen raaste: website mein coin toss,
  bahar hue toss ka result dalna, ya toss skip karke batting team chunna
- Match tie ho jaye to Super Over (1 over, zyada se zyada 2 wicket; phir tie ho to ek aur)
- Dusra scorer: match banane wala kisi aur khiladi ko scoring de sakta hai
- Scorecard PDF download aur Privacy/Help page
- YouTube Live: match banane wala/dusra scorer live link lagaye to match page par
  video ke neeche patla scorecard chipka dikhta hai; overlay link (/overlay/<matchId>)
  stream app (OBS aadi) mein laga kar YouTube video par bhi yehi card dikhta hai

## Technology (sab free shuruaat)
- Cloudflare Workers (website + API) — free plan
- Cloudflare D1 database — free plan
- Brevo email OTP ke liye — free plan 300 email/roz, domain zaroori nahi,
  sirf ek sender email verify karna padta hai
- Koi paid cheez nahi hai. Aage user badhein to free limit khatam ho sakti hai,
  tab domain/paid plan ka kharcha aa sakta hai — hamesha free ka waada nahi hai.

## Live karne ke steps (Roman Hindi)
1. GitHub repository mein ye saari files dalo (main branch).
2. Cloudflare par login karke Workers mein naya Worker banao aur GitHub repository jodo,
   ya computer se ye command chalao:
   - `npm install`
   - `npx wrangler login`
   - `npm run db:create` — jo `database_id` mile, use `wrangler.jsonc` mein
     `REPLACE_WITH_D1_DATABASE_ID` ki jagah dalo
   - `npm run db:schema` — database ki table ban jayengi
3. Brevo (brevo.com) par free account banao (apne Gmail se):
   - Settings → Senders mein apna Gmail add karke verify karo (confirmation link aayega)
   - SMTP & API → API Keys mein nayi API key banao (xkeysib- se shuru hoti hai)
   - API key kisi ko mat bhejo, GitHub par bilkul mat dalo
4. Cloudflare mein secrets lagao (Worker → Settings → Variables and Secrets, ya command se):
   - `npx wrangler secret put BREVO_API_KEY` — Brevo wali key dalo
   - `npx wrangler secret put EMAIL_FROM` — wahi Gmail dalo jo Brevo mein verify kiya hai
5. Deploy karo: `npm run deploy`
6. Jo link mile (jaise bihar-local-cricket-scoring.xxx.workers.dev) use khol kar check karo:
   account banao, email code aaya ya nahi, ek test match khelo.

Dhyaan do: BREVO_API_KEY aur EMAIL_FROM na lage hon to account ka code nahi jayega
aur website saaf error dikhayegi. OTP screen par kabhi nahi dikhta, sirf email par jata hai.

## Local test
- `npm test` — scoring engine ke test
- `npm run dev` — apne computer par website chalao (email ke liye `.dev.vars` mein
  BREVO_API_KEY aur EMAIL_FROM dalo, ye file GitHub par mat dalo)

## Files
- `src/index.js` — Worker API (account, OTP, match, tournament, career)
- `src/engine.js` — scoring ka hisaab (server par pakka)
- `public/` — website ka design (index.html, styles.css, app.js)
- `schema.sql` — database ki table
- `wrangler.jsonc` — Cloudflare setting
- `tests/engine.test.mjs` — scoring test
