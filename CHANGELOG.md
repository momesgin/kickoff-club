# Changelog

## [0.5.0](https://github.com/momesgin/kickoff-club/compare/v0.4.0...v0.5.0) (2026-12-10)


### Features

* **import:** read league screenshots with claude haiku and check them ([#126](https://github.com/momesgin/kickoff-club/issues/126)) ([75230ee](https://github.com/momesgin/kickoff-club/commit/75230eef8472ba639e26027d63a96a865f4272b3))
* **web:** add the create pool flow ([#118](https://github.com/momesgin/kickoff-club/issues/118)) ([0d73ba4](https://github.com/momesgin/kickoff-club/commit/0d73ba4dd968f9cae58ebddc74cf94ee38ffa764))
* **web:** add Your pools home and pool switcher ([#116](https://github.com/momesgin/kickoff-club/issues/116)) ([10a03f8](https://github.com/momesgin/kickoff-club/commit/10a03f89d53fb40c1cdd605b468eab1833755a15))
* **web:** ask to join a pool from its invite link ([#119](https://github.com/momesgin/kickoff-club/issues/119)) ([bc77e62](https://github.com/momesgin/kickoff-club/commit/bc77e62bfff3beec45eec06cc6ecbc22a7fd7968))
* **web:** invite players by email and QR code ([#120](https://github.com/momesgin/kickoff-club/issues/120)) ([042c3be](https://github.com/momesgin/kickoff-club/commit/042c3be8226eaec1a9dbf35eaf53de28eced5b6e))
* **web:** manage matchweek with who has picked and remind ([#124](https://github.com/momesgin/kickoff-club/issues/124)) ([8befe5a](https://github.com/momesgin/kickoff-club/commit/8befe5aa00013d16ab34ea8eaba2d1bdee818d93))
* **web:** manage settings with pool name, prize note and rules ([#125](https://github.com/momesgin/kickoff-club/issues/125)) ([8440481](https://github.com/momesgin/kickoff-club/commit/8440481b83ba3b8fa30fb9f854acb0a2b11e5ce4))
* **web:** manage tab with members, co-admins and admin handover ([#122](https://github.com/momesgin/kickoff-club/issues/122)) ([e038ac3](https://github.com/momesgin/kickoff-club/commit/e038ac3808aad15a8f50e6eb1e7c31540c110bac))
* **web:** match imported screenshots to matchweeks and players, and save the picks ([#128](https://github.com/momesgin/kickoff-club/issues/128)) ([6c9031e](https://github.com/momesgin/kickoff-club/commit/6c9031e8ce1e3db33253beea20663a7f1982f156))
* **web:** merge, rename and delete imported players in manage ([#123](https://github.com/momesgin/kickoff-club/issues/123)) ([e3f54bb](https://github.com/momesgin/kickoff-club/commit/e3f54bb5e63f02024fc4aa09dc75bd096963d650))
* **web:** upload league screenshots for import, with monthly spend caps ([#127](https://github.com/momesgin/kickoff-club/issues/127)) ([2572194](https://github.com/momesgin/kickoff-club/commit/2572194c9ef0fadc7a8db69f29ef96dc4133cad7))

## [0.4.0](https://github.com/momesgin/kickoff-club/compare/v0.3.0...v0.4.0) (2026-12-10)


### Features

* **core:** reveal picks and score the round at the deadline ([#111](https://github.com/momesgin/kickoff-club/issues/111)) ([5a9e88b](https://github.com/momesgin/kickoff-club/commit/5a9e88b3bed3ead450b714e2d2cd6e93ffbb2a57))
* **infra:** sync live scores and results ([#107](https://github.com/momesgin/kickoff-club/issues/107)) ([b879c24](https://github.com/momesgin/kickoff-club/commit/b879c24d5e0adad7b29b69e0396bee265c8f5e9f))
* **web:** add Everyone's picks to Results ([#113](https://github.com/momesgin/kickoff-club/issues/113)) ([8299163](https://github.com/momesgin/kickoff-club/commit/8299163f8955eeb8c9b6cde2a01708b2b95f3677))
* **web:** add Results page ([#112](https://github.com/momesgin/kickoff-club/issues/112)) ([32a1039](https://github.com/momesgin/kickoff-club/commit/32a1039db233997a5fb7069b06096948cc6a8336))
* **web:** add the Season table page ([#114](https://github.com/momesgin/kickoff-club/issues/114)) ([bf777a7](https://github.com/momesgin/kickoff-club/commit/bf777a7f753d50c4cf1107f70743e026100ad9bf))
* **web:** email players when picks open ([#115](https://github.com/momesgin/kickoff-club/issues/115)) ([4b1fdb8](https://github.com/momesgin/kickoff-club/commit/4b1fdb84078ddfc1c86e6f82be755071957a5271))


### Bug fixes

* **infra:** let the database sleep between live score runs ([#109](https://github.com/momesgin/kickoff-club/issues/109)) ([7e2b536](https://github.com/momesgin/kickoff-club/commit/7e2b536044ef6311af8355bede3cfb3d37ecfa9b))
* **infra:** run deadline reminders hourly so the database can sleep ([#110](https://github.com/momesgin/kickoff-club/issues/110)) ([fc2f0bf](https://github.com/momesgin/kickoff-club/commit/fc2f0bf68f10f695eba2122efc1d795f042a2a34))

## [0.3.0](https://github.com/momesgin/kickoff-club/compare/v0.2.1...v0.3.0) (2026-12-10)


### Features

* **core:** add matchweek deadline logic ([#97](https://github.com/momesgin/kickoff-club/issues/97)) ([b97b44f](https://github.com/momesgin/kickoff-club/commit/b97b44f816ab85eae5a0beb58b8578cbce9e9e80))
* **core:** add scoring rules ([#95](https://github.com/momesgin/kickoff-club/issues/95)) ([45df084](https://github.com/momesgin/kickoff-club/commit/45df0848b757118eedc38434ff938a7303394dd2))
* **core:** seal picks with timelock encryption ([#99](https://github.com/momesgin/kickoff-club/issues/99)) ([58dd803](https://github.com/momesgin/kickoff-club/commit/58dd803fb640dcc5ff63f8eccae27a35eb148603))
* **email:** send deadline reminders ([#106](https://github.com/momesgin/kickoff-club/issues/106)) ([a52a3dd](https://github.com/momesgin/kickoff-club/commit/a52a3ddee369079f26924c02f1957461eeb67b33))
* **email:** send pick receipt email ([#101](https://github.com/momesgin/kickoff-club/issues/101)) ([cc764c2](https://github.com/momesgin/kickoff-club/commit/cc764c2c8a23b1e3c0313bd9610cbbd77ad3afd5))
* **infra:** sync fixtures from football-data.org ([#98](https://github.com/momesgin/kickoff-club/issues/98)) ([39ebd50](https://github.com/momesgin/kickoff-club/commit/39ebd50d2df76d6e5fca6bb470cad567aec62894))
* **web:** add landing and sign-in page ([#104](https://github.com/momesgin/kickoff-club/issues/104)) ([145d35a](https://github.com/momesgin/kickoff-club/commit/145d35adb01d8141d77b2e07a598696cd51172a7))
* **web:** add My picks page and submit ([#100](https://github.com/momesgin/kickoff-club/issues/100)) ([35254f4](https://github.com/momesgin/kickoff-club/commit/35254f4ccea71152c94a2af446e11a49131c51a9))
* **web:** add profile and settings page ([#105](https://github.com/momesgin/kickoff-club/issues/105)) ([746908b](https://github.com/momesgin/kickoff-club/commit/746908b97fea37381a8e5666e5cda5bdb2ca6b60))

## [0.2.1](https://github.com/momesgin/kickoff-club/compare/v0.2.0...v0.2.1) (2026-12-09)


### Features

* **ui:** add app header, bottom nav and sub-tabs ([#90](https://github.com/momesgin/kickoff-club/issues/90)) ([0d79d17](https://github.com/momesgin/kickoff-club/commit/0d79d176268e284665f7f023bd2bf6dc0dc95953))
* **ui:** add badge, avatar, shirt and check badge ([#82](https://github.com/momesgin/kickoff-club/issues/82)) ([3ef68e1](https://github.com/momesgin/kickoff-club/commit/3ef68e1f3e630bfb12d8af5a36b7aa1a680d3f3a))
* **ui:** add bottom sheet and dropdown ([#91](https://github.com/momesgin/kickoff-club/issues/91)) ([8d2c992](https://github.com/momesgin/kickoff-club/commit/8d2c992ff82894e01f7af98109f9df9b1222ba1a))
* **ui:** add Button ([#81](https://github.com/momesgin/kickoff-club/issues/81)) ([34ab533](https://github.com/momesgin/kickoff-club/commit/34ab533943bed0bf7ffc2a38dfa0a3336feae92f))
* **ui:** add cards, list rows and empty states ([#92](https://github.com/momesgin/kickoff-club/issues/92)) ([8206031](https://github.com/momesgin/kickoff-club/commit/8206031924f5757c63f7ba00720e07cc07a2bd90))
* **ui:** add form controls ([#83](https://github.com/momesgin/kickoff-club/issues/83)) ([96e8510](https://github.com/momesgin/kickoff-club/commit/96e85107386f34699b5277e6f32fb7729886ba71))
* **ui:** add icons and logo mark ([#79](https://github.com/momesgin/kickoff-club/issues/79)) ([4e03914](https://github.com/momesgin/kickoff-club/commit/4e039142b7705548482e3aca7da941154fa9751a))
* **ui:** add match row, date header and submit bar ([#85](https://github.com/momesgin/kickoff-club/issues/85)) ([1a09d64](https://github.com/momesgin/kickoff-club/commit/1a09d644f5da8431e44426f31d8ba4a4fe578713))
* **ui:** add pick toggle ([#84](https://github.com/momesgin/kickoff-club/issues/84)) ([2ad2e61](https://github.com/momesgin/kickoff-club/commit/2ad2e6101859999dd6dab5509a9d69dd18ccd5c5))
* **ui:** add results card and split bar ([#86](https://github.com/momesgin/kickoff-club/issues/86)) ([5ef4029](https://github.com/momesgin/kickoff-club/commit/5ef40290201e82b52ccfad34ebc6006aa1ab3112))
* **ui:** add season table and form bars ([#89](https://github.com/momesgin/kickoff-club/issues/89)) ([c952e66](https://github.com/momesgin/kickoff-club/commit/c952e66d73c67a9096da095195f3ea38536d80fe))

## [0.2.0](https://github.com/momesgin/kickoff-club/compare/v0.1.0...v0.2.0) (2026-12-09)


### Features

* **tokens:** generate CSS variables and TS from tokens.json ([#76](https://github.com/momesgin/kickoff-club/issues/76)) ([9157b20](https://github.com/momesgin/kickoff-club/commit/9157b203ecb135c2f3f2d62837f4465a3d77e2d2))
* **web:** show friendly time zone names ([#74](https://github.com/momesgin/kickoff-club/issues/74)) ([f81b427](https://github.com/momesgin/kickoff-club/commit/f81b4278e003c9ab772a935af2acd403ce70e5b1))

## 0.1.0 (2026-12-09)


### Features

* **db:** add schema v1 for competitions, pools and picks ([#66](https://github.com/momesgin/kickoff-club/issues/66)) ([c5cd213](https://github.com/momesgin/kickoff-club/commit/c5cd213e4831db93fc285f3a503c8955f64061db))
* **db:** set up Postgres with Drizzle and migrations ([#65](https://github.com/momesgin/kickoff-club/issues/65)) ([f052278](https://github.com/momesgin/kickoff-club/commit/f0522780eb668329d91c0da3605aba0feb8749e2))
* **web:** add Next.js app shell with themes and security headers ([#67](https://github.com/momesgin/kickoff-club/issues/67)) ([dc27da1](https://github.com/momesgin/kickoff-club/commit/dc27da1ef8d3d0e5633482c9a264fbbe0868450b))
* **web:** add sign-in with Google and email code ([#68](https://github.com/momesgin/kickoff-club/issues/68)) ([e987aff](https://github.com/momesgin/kickoff-club/commit/e987aff768fa0558683f9628e035a8a31772c6ee))


### Documentation

* add architecture overview and decision records ([#64](https://github.com/momesgin/kickoff-club/issues/64)) ([a050aa3](https://github.com/momesgin/kickoff-club/commit/a050aa3f2756e211da82bcb63e8819f8b40c31a9))
