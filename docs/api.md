# API reference

Base path: `/api`. JSON routes expect and return JSON unless noted. Authenticated
routes require `Authorization: Bearer <JWT>`. Error response bodies generally
contain an `error` string. This reference describes route implementations; it
does not guarantee a live database or provider is configured.

| Method | Path | Auth | Purpose |
| --- | --- | :---: | --- |
| GET | `/health` | No | API process health |
| POST | `/auth/register` | No | Create an account |
| POST | `/auth/login` | No | Verify credentials and issue a JWT |
| GET | `/auth/me` | Yes | Return the authenticated account |
| GET, PUT | `/profile` | Yes | Read or upsert the style profile |
| GET, POST | `/wardrobe` | Yes | List or create wardrobe items |
| PUT, DELETE | `/wardrobe/:itemId` | Yes | Update or delete an owned item |
| POST | `/outfits/generate` | Yes | Generate a deterministic plan (1–14 days) |
| GET | `/outfits` | Yes | List outfit plans |
| PATCH | `/outfits/:planId` | Yes | Update status, mood, or plan date |
| POST | `/chat` | Yes | Send a message to Gemini |
| GET | `/chat/sessions` | Yes | List chat sessions and messages |
| POST | `/preferences/signals` | Yes | Record a preference signal |
| GET | `/recommendations/purchases` | Yes | Get basic category-gap suggestions |
| GET, POST | `/purchase-wishlist` | Yes | List or add wishlist items |
| GET, PUT | `/notifications/preferences` | Yes | Read or save notification preferences |
| GET | `/notifications` | Yes | List in-app notifications |
| PATCH | `/notifications/:notificationId/read` | Yes | Mark an owned notification read |
| GET | `/scheduled-jobs` | Yes | List scheduled jobs |
| GET | `/account/export` | Yes | Download a JSON account export |
| DELETE | `/account` | Yes | Permanently delete the authenticated account |

The web development server proxies `/api` requests to the API. The health
endpoint reports process health only; it does not check PostgreSQL or Gemini.

Not currently exposed: image upload, inspiration-board CRUD, push-notification
registration, password reset, calendar integration, and a dedicated outfit
swap/replacement endpoint.
