# Tayo Pa Rin

A Taglish love letter for couples who are far apart. It opens with a date only the two of them know.

**Try it: https://tayoparin.pages.dev** ([open the demo letter](https://tayoparin.pages.dev/card.html#demo), passcode 10-23-2025)

![Tayo Pa Rin](site/assets/img/preview-maker.jpg)

Plain HTML, CSS and JavaScript. No framework, no account, no cookies, and no requests to other websites.

- `site/index.html` is the form where the letter is written.
- `site/card.html` is what the partner opens.
- `site/privacy.html` is the privacy page.

## How It Works

No letter is ever stored. The whole letter is inside the link, after the `#`, and browsers do not send that part to the website.

1. The letter is compressed.
2. It is locked with AES-GCM. The key comes from the date (PBKDF2, 200,000 rounds).
3. The result becomes the link that is sent to the partner.

**Its limit:** a date is easy to guess, and a script can try every date of a few years quickly. The passcode is for the surprise, not for secrets. The two names and the hint can be read without it. The form and the privacy page say so too.

## Counting

The site counts three things a day: how often the form was opened, how many links were made, and how many letters were opened. The page sends one word (`maker`, `made` or `read`) and nothing else: no names, no letter, no cookie, no IP address. `site/_worker.js` adds 1 to that day's number in a small Cloudflare D1 database (`counter/schema.sql`). Without a database it counts nothing.

## Link Length

The form stops at 2,000 characters for the whole link, a careful limit for chat apps. Emoji take more room, so the counter under the form decides.

## Run It

Open `site/index.html`, or start a small local server that behaves like the live site:

    python tests/serve.py    # http://127.0.0.1:8801

## Test It

    pip install pytest playwright
    python -m pytest tests

The tests use the normal Google Chrome app. They write, send and open letters at phone and desktop sizes, check time zones and 29 February, try broken links, and fail on any request to another website.

## Credits

The drawings are original. The fonts Nunito and Caveat are under the SIL Open Font License (`site/assets/fonts`). Bea and Migs in the demo are fictional.
