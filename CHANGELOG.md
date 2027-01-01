# Changelog

## [0.14.0](https://github.com/momesgin/kickoff-club/compare/v0.13.0...v0.14.0) (2027-01-01)


### Features

* **db:** remind players who are only in EPL and have never picked ([#733](https://github.com/momesgin/kickoff-club/issues/733)) ([420ac71](https://github.com/momesgin/kickoff-club/commit/420ac71174a883dba5f6ac0a75c416a9df98666c))
* **infra:** call the reminders job every hour from Cloudflare ([#734](https://github.com/momesgin/kickoff-club/issues/734)) ([4f29106](https://github.com/momesgin/kickoff-club/commit/4f291065fdf48b05b9f2f63effe8b119a7aef357))
* **ui:** bring back a weaker kit glow for teams with a logo ([#692](https://github.com/momesgin/kickoff-club/issues/692)) ([4328d43](https://github.com/momesgin/kickoff-club/commit/4328d43d9ed0dd22a0e9f842c022e88587bed6e1))
* **ui:** give live cards the same glow and logos as other match cards ([#694](https://github.com/momesgin/kickoff-club/issues/694)) ([b74fdb1](https://github.com/momesgin/kickoff-club/commit/b74fdb1998bfd0adabe04d9614daca3288e09327))
* **ui:** make the faded team logos on match cards stronger ([#695](https://github.com/momesgin/kickoff-club/issues/695)) ([a4f3c09](https://github.com/momesgin/kickoff-club/commit/a4f3c092ce3f98a3d02f8504d2d143e7cf4347a9))
* **ui:** show the kit glow only for teams without a logo ([#688](https://github.com/momesgin/kickoff-club/issues/688)) ([aee77be](https://github.com/momesgin/kickoff-club/commit/aee77be65d144cdeddbb2a3a7846d32a529b6f02))
* **web:** import a table at any time in a Home/Away league ([#673](https://github.com/momesgin/kickoff-club/issues/673)) ([7f9ebb4](https://github.com/momesgin/kickoff-club/commit/7f9ebb4e79379a220818f57939b919183a275f2d))
* **web:** keep Create, Join and Find in view, and order all leagues in one list ([#678](https://github.com/momesgin/kickoff-club/issues/678)) ([090f084](https://github.com/momesgin/kickoff-club/commit/090f084b0e0b7c5c0eb5f4b938c2150cf659a624))
* **web:** let friends join a league at once from an invite link ([#714](https://github.com/momesgin/kickoff-club/issues/714)) ([b18af45](https://github.com/momesgin/kickoff-club/commit/b18af45631110200f63599dabe7b3753a2398ad5))
* **web:** let the admin change points at any time in a Home/Away league ([#667](https://github.com/momesgin/kickoff-club/issues/667)) ([9d399bd](https://github.com/momesgin/kickoff-club/commit/9d399bd9cbbda479d458e5a8b2a0a682d2a2b922))
* **web:** one check for an import instead of two ([#676](https://github.com/momesgin/kickoff-club/issues/676)) ([e6651b5](https://github.com/momesgin/kickoff-club/commit/e6651b514af7f852d8362e59067d511791d03b71))
* **web:** open Connected apps in place on Profile ([#742](https://github.com/momesgin/kickoff-club/issues/742)) ([d422f7a](https://github.com/momesgin/kickoff-club/commit/d422f7acaaafb623cbd699fe3d38ecd102acb6eb))
* **web:** open Invite players as a popup on desktop ([#711](https://github.com/momesgin/kickoff-club/issues/711)) ([c79c9b1](https://github.com/momesgin/kickoff-club/commit/c79c9b1c7a2856d678208a71be851fa800bdce9c))
* **web:** open Results on the next matchweek 2 days before its deadline ([#722](https://github.com/momesgin/kickoff-club/issues/722)) ([c43de4c](https://github.com/momesgin/kickoff-club/commit/c43de4cbe46763906e9363b14ca2957becb5ec40))
* **web:** open the compare page as a popup on desktop ([#712](https://github.com/momesgin/kickoff-club/issues/712)) ([6cd3c6c](https://github.com/momesgin/kickoff-club/commit/6cd3c6c7cc35faa5e796f282aa6944ccd007ebcb))
* **web:** open the table after saving an import ([#674](https://github.com/momesgin/kickoff-club/issues/674)) ([5bf81cc](https://github.com/momesgin/kickoff-club/commit/5bf81cc1f3f3a9ac54053f936ea6a045b794f0b7))
* **web:** read the legal owner's name and email from settings ([#718](https://github.com/momesgin/kickoff-club/issues/718)) ([78a3990](https://github.com/momesgin/kickoff-club/commit/78a3990a8771975721d5ca001d0a6a4fb2b821dc))
* **web:** say which team is at home in the Home/Away note ([#670](https://github.com/momesgin/kickoff-club/issues/670)) ([c24ca25](https://github.com/momesgin/kickoff-club/commit/c24ca25a365ae5aec239a0e2dbecd19f92951c2c))
* **web:** set name, time zone, emails and reminders on a better welcome page ([#716](https://github.com/momesgin/kickoff-club/issues/716)) ([ad545df](https://github.com/momesgin/kickoff-club/commit/ad545dfc54b27428978229896fad3ae8a8c5c641))
* **web:** show the date once per day above match cards ([#703](https://github.com/momesgin/kickoff-club/issues/703)) ([1ae3463](https://github.com/momesgin/kickoff-club/commit/1ae346312e422520d44c2771ca424930e85a6a05))
* **web:** show the join page as one card on desktop ([#710](https://github.com/momesgin/kickoff-club/issues/710)) ([d5198b3](https://github.com/momesgin/kickoff-club/commit/d5198b30480c5496e6661398a3ec8c851a815d17))


### Bug fixes

* **db:** count Armin's EPL from Matchweek 20 ([#706](https://github.com/momesgin/kickoff-club/issues/706)) ([7f4067a](https://github.com/momesgin/kickoff-club/commit/7f4067aac35e0ccd1b273d649e6ad5ae8581e748))
* show full time at once and keep live scores steady ([#744](https://github.com/momesgin/kickoff-club/issues/744)) ([3f67d8a](https://github.com/momesgin/kickoff-club/commit/3f67d8ada4841f79e3ef471f605c41e410fa3ff8))
* **web:** choose the custom reminder time from whole hours ([#730](https://github.com/momesgin/kickoff-club/issues/730)) ([c4c654e](https://github.com/momesgin/kickoff-club/commit/c4c654e0f8931b1e7372cfab780c1d74689e884d))
* **web:** give My picks and Results the same columns on wide screens ([#697](https://github.com/momesgin/kickoff-club/issues/697)) ([de15c2b](https://github.com/momesgin/kickoff-club/commit/de15c2bbb0ab1bbe594536287ab45f3449002c45))
* **web:** keep the league header in place on Manage ([#691](https://github.com/momesgin/kickoff-club/issues/691)) ([dae4585](https://github.com/momesgin/kickoff-club/commit/dae45858d9abca4f55733028f42df609cc709637))
* **web:** line up the name card with the Theme card on Profile ([#741](https://github.com/momesgin/kickoff-club/issues/741)) ([0fb407d](https://github.com/momesgin/kickoff-club/commit/0fb407dfc364a0eb4a1d82ddff319f58d7e14d31))
* **web:** line up the right column with the first match card ([#684](https://github.com/momesgin/kickoff-club/issues/684)) ([f7fd9df](https://github.com/momesgin/kickoff-club/commit/f7fd9df3a04de08ef3de53e93474e9c4d78204f0))
* **web:** open the league menu next to its 3 dots, with more actions in it ([#682](https://github.com/momesgin/kickoff-club/issues/682)) ([fd3fd16](https://github.com/momesgin/kickoff-club/commit/fd3fd16375384c901702f16fbd6a60b206c03272))
* **web:** open the player menu in Members next to its 3 dots on wide screens ([#689](https://github.com/momesgin/kickoff-club/issues/689)) ([a85ec83](https://github.com/momesgin/kickoff-club/commit/a85ec83f67c2707087fed0bbad97816916a64884))
* **web:** reload Results when the first match of a matchweek kicks off ([#736](https://github.com/momesgin/kickoff-club/issues/736)) ([9ca3d97](https://github.com/momesgin/kickoff-club/commit/9ca3d97687a0bc9bf7ce884f3cabb9353c1b401a))
* **web:** remove the My picks link from a locked matchweek on Results ([#686](https://github.com/momesgin/kickoff-club/issues/686)) ([103f7ba](https://github.com/momesgin/kickoff-club/commit/103f7ba13e50c56db407eaac2f22d46099d2901b))
* **web:** save final scores more than 3 hours after kickoff ([#701](https://github.com/momesgin/kickoff-club/issues/701)) ([185b268](https://github.com/momesgin/kickoff-club/commit/185b26837322f3756b03d90b95694bb3dc62a221))
* **web:** show a match as live as soon as Big Balls says so ([#738](https://github.com/momesgin/kickoff-club/issues/738)) ([46bb7da](https://github.com/momesgin/kickoff-club/commit/46bb7dafa8a364930a87524390772a91a0b09f78))
* **web:** show more of the app pictures on the phone landing page ([#726](https://github.com/momesgin/kickoff-club/issues/726)) ([cc1060a](https://github.com/momesgin/kickoff-club/commit/cc1060a39e96706cb4f91f341e27d90a93a58271))
* **web:** soften the text of the no picks note on Results ([#693](https://github.com/momesgin/kickoff-club/issues/693)) ([0c3f807](https://github.com/momesgin/kickoff-club/commit/0c3f807f8e61b714c0d8cb3b0c9165350e195b50))
* **web:** stop showing finished matches as live to the first visitor ([#698](https://github.com/momesgin/kickoff-club/issues/698)) ([3d7e43b](https://github.com/momesgin/kickoff-club/commit/3d7e43b84acc1dd19286261b290507feaaea6f9a))
* **web:** update the date on the privacy policy and the terms ([#720](https://github.com/momesgin/kickoff-club/issues/720)) ([015f9f5](https://github.com/momesgin/kickoff-club/commit/015f9f58d449be9dd50399697c837c3330273ae5))

## [0.13.0](https://github.com/momesgin/kickoff-club/compare/v0.12.0...v0.13.0) (2026-12-28)


### Features

* **db:** delete one account by email ([#645](https://github.com/momesgin/kickoff-club/issues/645)) ([8ff3109](https://github.com/momesgin/kickoff-club/commit/8ff31090d55daa33df3797b80f11bc3a9c27d8b4))
* **fixtures:** live scores from Big Balls, football-data.org as backup ([#604](https://github.com/momesgin/kickoff-club/issues/604)) ([64e3dd6](https://github.com/momesgin/kickoff-club/commit/64e3dd6dd6192a3a460a57e0e00eae579bf8f390))
* **infra:** back up the production database every night and test the restore ([#624](https://github.com/momesgin/kickoff-club/issues/624)) ([d2d427b](https://github.com/momesgin/kickoff-club/commit/d2d427ba4213ca09718f8596da7df234e84ba259))
* **ui:** move the team colours and wave the logos on a live match card ([#616](https://github.com/momesgin/kickoff-club/issues/616)) ([700310d](https://github.com/momesgin/kickoff-club/commit/700310deb77ab169fdfb83668dd5afbfabcb6fa0))
* **ui:** put the logos next to the score on wide match cards ([#665](https://github.com/momesgin/kickoff-club/issues/665)) ([ab04162](https://github.com/momesgin/kickoff-club/commit/ab0416246a3920cedcf6185c5296c7f9064e8366))
* **ui:** remove "Tap to pick" from empty pick cards ([#660](https://github.com/momesgin/kickoff-club/issues/660)) ([b6b27c6](https://github.com/momesgin/kickoff-club/commit/b6b27c68806b7fcc94f34ebb0c3f48cc06548137))
* **ui:** roll the number when a pick card opens and closes ([#631](https://github.com/momesgin/kickoff-club/issues/631)) ([4cb66ad](https://github.com/momesgin/kickoff-club/commit/4cb66ad7c7dbc80354859f4ba72c6cceb1780d1f))
* **ui:** scale team names and logos with the match cards ([#658](https://github.com/momesgin/kickoff-club/issues/658)) ([6666793](https://github.com/momesgin/kickoff-club/commit/6666793e5e6523709e23fb8599bfec30dedb55ac))
* **web:** compare yourself with another player ([#612](https://github.com/momesgin/kickoff-club/issues/612)) ([5896c17](https://github.com/momesgin/kickoff-club/commit/5896c17880760433b238885a7fa84e58f95b1a0c))
* **web:** cover picks made on another device with glass ([#620](https://github.com/momesgin/kickoff-club/issues/620)) ([de96416](https://github.com/momesgin/kickoff-club/commit/de964168038a7c81bece2bcb4c363268ab9803ad))
* **web:** let a new league start from any open matchweek ([#662](https://github.com/momesgin/kickoff-club/issues/662)) ([7cd61f6](https://github.com/momesgin/kickoff-club/commit/7cd61f65d0ad6b8e70a1bea8d918f88cefbc9ff8))
* **web:** privacy policy and terms pages ([#646](https://github.com/momesgin/kickoff-club/issues/646)) ([332470e](https://github.com/momesgin/kickoff-club/commit/332470e5a69fdd0ad276fef9268c0e1fa2049525))
* **web:** share a picture of a finished matchweek ([#611](https://github.com/momesgin/kickoff-club/issues/611)) ([0a9fa7d](https://github.com/momesgin/kickoff-club/commit/0a9fa7df17985547db1d8589b0a8ad3d0e69858e))
* **web:** show the next matchweek sooner on the Picks tab ([#614](https://github.com/momesgin/kickoff-club/issues/614)) ([69b9218](https://github.com/momesgin/kickoff-club/commit/69b92182902d5c3d06c87577aa7d72dbf8d43b8e))
* **web:** show who is in on the Picks tab before the deadline ([#609](https://github.com/momesgin/kickoff-club/issues/609)) ([3d976ff](https://github.com/momesgin/kickoff-club/commit/3d976ffb9ebbdee19827670ed894e65bcecedc6b))
* **web:** use the flat score summary on Results ([#622](https://github.com/momesgin/kickoff-club/issues/622)) ([8f9d3c6](https://github.com/momesgin/kickoff-club/commit/8f9d3c6d189afdf9737ae879b054c64356dd3a88))


### Bug fixes

* **db:** EPL second half league counts from Matchweek 20 ([#648](https://github.com/momesgin/kickoff-club/issues/648)) ([a14ffc7](https://github.com/momesgin/kickoff-club/commit/a14ffc7cfa856cb7d0d93d9fed073de57c6163cc))
* keep the deadline when the first match is postponed ([#644](https://github.com/momesgin/kickoff-club/issues/644)) ([ef5ace4](https://github.com/momesgin/kickoff-club/commit/ef5ace4059a6d923aa1827e8a80b376ec7214d86))
* **ui:** keep the numbers still while a pick card opens ([#640](https://github.com/momesgin/kickoff-club/issues/640)) ([ab5886f](https://github.com/momesgin/kickoff-club/commit/ab5886f883df5639f351406577b261b661ec656c))
* **web:** keep the bottom bar at the foot of short pages in the iPhone app ([#627](https://github.com/momesgin/kickoff-club/issues/627)) ([5aac22c](https://github.com/momesgin/kickoff-club/commit/5aac22c53aeab3dc9e4f534d3d957989a05a2885))
* **web:** keep the Leagues header tidy when the invite form is open ([#650](https://github.com/momesgin/kickoff-club/issues/650)) ([42d508a](https://github.com/momesgin/kickoff-club/commit/42d508a642ad515a747878bd285b0f4d39c729c2))
* **web:** leagues that start later show the right matchweeks ([#654](https://github.com/momesgin/kickoff-club/issues/654)) ([0bf7945](https://github.com/momesgin/kickoff-club/commit/0bf7945f1ccb5dee0844ebbc476b8120a8dc6c4b))
* **web:** leave Last 5 out of the table note on phones ([#607](https://github.com/momesgin/kickoff-club/issues/607)) ([e3b74ee](https://github.com/momesgin/kickoff-club/commit/e3b74ee662cff6c956c5f8b3fe08923e4a28f90f))
* **web:** open the Picks tab on the next matchweek when its deadline is close ([#629](https://github.com/momesgin/kickoff-club/issues/629)) ([61ce052](https://github.com/momesgin/kickoff-club/commit/61ce052f24ce24e5864c40ceec6b100892b26060))
* **web:** remove the Matchweek recap option from Profile ([#610](https://github.com/momesgin/kickoff-club/issues/610)) ([b424dbc](https://github.com/momesgin/kickoff-club/commit/b424dbcc48e8ffb50746a0749eed5d599d5443d0))
* **web:** round winner card shows points in score leagues ([#606](https://github.com/momesgin/kickoff-club/issues/606)) ([1cb6b2c](https://github.com/momesgin/kickoff-club/commit/1cb6b2c140a1011a3d0665a6d682012c22719abb))
* **web:** say that starting points are closed on the import page ([#664](https://github.com/momesgin/kickoff-club/issues/664)) ([f9a1360](https://github.com/momesgin/kickoff-club/commit/f9a1360e83ad257bfaf31649781b4779a445be35))
* **web:** say when a cleared pick may still count ([#639](https://github.com/momesgin/kickoff-club/issues/639)) ([de75767](https://github.com/momesgin/kickoff-club/commit/de75767a54e43a47ea1fd29661efd34e2fa53498))
* **web:** say why My picks couldn't save ([#636](https://github.com/momesgin/kickoff-club/issues/636)) ([6402746](https://github.com/momesgin/kickoff-club/commit/6402746bbcb9e80d4e084a98ee29582032048034))
* **web:** say why Results has no picks for a matchweek ([#608](https://github.com/momesgin/kickoff-club/issues/608)) ([4a9cab4](https://github.com/momesgin/kickoff-club/commit/4a9cab4bd40b374c63135f904aae0be1da8d2557))
* **web:** send the sign-in code as soon as it is pasted ([#637](https://github.com/momesgin/kickoff-club/issues/637)) ([1475871](https://github.com/momesgin/kickoff-club/commit/1475871c4209334e4c6b151a021e6e87a1c9d912))
* **web:** show the deadline counter on desktop again ([#652](https://github.com/momesgin/kickoff-club/issues/652)) ([2533d43](https://github.com/momesgin/kickoff-club/commit/2533d43f9e955ff40e8bdd29d4736e6e763891fa))


### Documentation

* record the first restore drill ([#625](https://github.com/momesgin/kickoff-club/issues/625)) ([de10fae](https://github.com/momesgin/kickoff-club/commit/de10faed8070e764a1a214070505b36a04d795fd))

## [0.12.0](https://github.com/momesgin/kickoff-club/compare/v0.11.0...v0.12.0) (2026-12-27)


### Features

* **db:** public leagues and more players in the local test data, for demo videos ([#568](https://github.com/momesgin/kickoff-club/issues/568)) ([41fe2a6](https://github.com/momesgin/kickoff-club/commit/41fe2a67bfb3e7edd4fd859d1ab3425bccd4f4e2))
* **web:** fit the landing page on one phone screen and turn Continue with email into the field ([#574](https://github.com/momesgin/kickoff-club/issues/574)) ([b51f630](https://github.com/momesgin/kickoff-club/commit/b51f63002b8922bfdf8d88ee15673092c39b751b))
* **web:** LinkedIn and README videos, and clearer team badges on match cards ([#590](https://github.com/momesgin/kickoff-club/issues/590)) ([4317213](https://github.com/momesgin/kickoff-club/commit/43172137abb3e05ff0e75dd1c2474490e3421535))
* **web:** show a bigger deadline counter above the My picks tracker ([#576](https://github.com/momesgin/kickoff-club/issues/576)) ([0be4689](https://github.com/momesgin/kickoff-club/commit/0be4689345667a2e48c9ee33336d43df1541141b))


### Bug fixes

* let pnpm dev use the DATABASE_URL set in the terminal ([#588](https://github.com/momesgin/kickoff-club/issues/588)) ([cb53891](https://github.com/momesgin/kickoff-club/commit/cb53891142815b6dcea27056bfd9e4c16a03acbc))
* **ui:** flat matchweek arrows with a 2px ring ([#586](https://github.com/momesgin/kickoff-club/issues/586)) ([2d34405](https://github.com/momesgin/kickoff-club/commit/2d3440590d73b866a1bc18aefb368c6dfffa7b3a))
* **web:** slide the league tabs to the new tab after a tap ([#582](https://github.com/momesgin/kickoff-club/issues/582)) ([217b300](https://github.com/momesgin/kickoff-club/commit/217b3005155b433c9f06e8139661af7ee6db3f0f))
* **web:** talk about matchweeks, not weeks, in the app's words ([#570](https://github.com/momesgin/kickoff-club/issues/570)) ([aa53027](https://github.com/momesgin/kickoff-club/commit/aa530278d2a0e3df654e70ccc83311042c1fe17a))


### Documentation

* add the demo video to the README ([#602](https://github.com/momesgin/kickoff-club/issues/602)) ([b9ad2cb](https://github.com/momesgin/kickoff-club/commit/b9ad2cb0c1fcfe935dda21c5f2714faf115f3e02))
* bring the README up to date with public leagues and score picks ([#565](https://github.com/momesgin/kickoff-club/issues/565)) ([5c0f80d](https://github.com/momesgin/kickoff-club/commit/5c0f80d1c3dfd75dbd5672b292c2af9f8a62719f))

## [0.11.0](https://github.com/momesgin/kickoff-club/compare/v0.10.0...v0.11.0) (2026-12-22)


### Features

* **db:** everyone is in EPL, with no tap ([#478](https://github.com/momesgin/kickoff-club/issues/478)) ([3cc932f](https://github.com/momesgin/kickoff-club/commit/3cc932f990d5a1dc722cb1d96471eb6a4e26267c))
* **db:** make the app owner admin of competition leagues ([#508](https://github.com/momesgin/kickoff-club/issues/508)) ([6311d0e](https://github.com/momesgin/kickoff-club/commit/6311d0eab59aaff21a4f56b7a0005ecaa0f4804c))
* **db:** one command for local test data ([#520](https://github.com/momesgin/kickoff-club/issues/520)) ([944f96f](https://github.com/momesgin/kickoff-club/commit/944f96f3b37dc927788c680296f2597084f92932))
* **db:** rename EPL to Everyone’s EPL · Second Half ([#494](https://github.com/momesgin/kickoff-club/issues/494)) ([e75787d](https://github.com/momesgin/kickoff-club/commit/e75787d630556d9d12c61ee2041bc0a8275a61a6))
* **db:** reset script and Home/Away league seed with starting points ([#506](https://github.com/momesgin/kickoff-club/issues/506)) ([aa641c5](https://github.com/momesgin/kickoff-club/commit/aa641c53ba0e7afc87da70b2f4f3091068925ced))
* **mcp-server:** the assistant and MCP tools read score picks ([#479](https://github.com/momesgin/kickoff-club/issues/479)) ([7cf030a](https://github.com/momesgin/kickoff-club/commit/7cf030a8c8afc8949ff9be9ce607e0050f8a0cce))
* private and public leagues, with search and filters on the Leagues page ([#537](https://github.com/momesgin/kickoff-club/issues/537)) ([5425f47](https://github.com/momesgin/kickoff-club/commit/5425f471c1bb6667a48edc73c6ba6f978b927c2d))
* score picks, with a sealed score on each pick ([#474](https://github.com/momesgin/kickoff-club/issues/474)) ([168bdeb](https://github.com/momesgin/kickoff-club/commit/168bdebda0af1a4b3cabe9b26f576b357fc919be))
* **ui:** animate opening pick cards, restore bottom bar icon colour, space Results title ([#524](https://github.com/momesgin/kickoff-club/issues/524)) ([77f3be1](https://github.com/momesgin/kickoff-club/commit/77f3be1a1240b76326799e220b9714d381ade733))
* **ui:** capsule score stepper with plus and minus buttons ([#485](https://github.com/momesgin/kickoff-club/issues/485)) ([89958af](https://github.com/momesgin/kickoff-club/commit/89958afa417b6b0ac83b8b705c60288894793054))
* **ui:** faded team logo backgrounds on cards, plus scroll highlight fix and neutral Public badge ([#553](https://github.com/momesgin/kickoff-club/issues/553)) ([5eb4c38](https://github.com/momesgin/kickoff-club/commit/5eb4c387bcdea5e04c896bcfa591f0378229f630))
* **ui:** pick cards drop the score highlight on an outside tap, open and close faster ([#533](https://github.com/momesgin/kickoff-club/issues/533)) ([30a20c9](https://github.com/momesgin/kickoff-club/commit/30a20c9d179a80e37819fb850aa109231963801f))
* **ui:** raised look for league cards ([#504](https://github.com/momesgin/kickoff-club/issues/504)) ([0ea5a27](https://github.com/momesgin/kickoff-club/commit/0ea5a2746f8f654def4450c61addee29a19471af))
* **ui:** raised look for result cards and glow for dark kits ([#502](https://github.com/momesgin/kickoff-club/issues/502)) ([a6868b2](https://github.com/momesgin/kickoff-club/commit/a6868b2bfc762a9f95d381836c2aeaf6779535ab))
* **ui:** raised match cards with team colours ([#486](https://github.com/momesgin/kickoff-club/issues/486)) ([939c0a2](https://github.com/momesgin/kickoff-club/commit/939c0a2079890e96eaec669768a271265fc07286))
* **ui:** simpler league table and less lime ([#522](https://github.com/momesgin/kickoff-club/issues/522)) ([04647a3](https://github.com/momesgin/kickoff-club/commit/04647a3995fd1857420f67855ebac83ff7e66803))
* **web:** call pools leagues ([#462](https://github.com/momesgin/kickoff-club/issues/462)) ([8b9a181](https://github.com/momesgin/kickoff-club/commit/8b9a1818244b3c1ee56897a0716ef8233ac55ad5))
* **web:** clear a saved pick before the deadline ([#488](https://github.com/momesgin/kickoff-club/issues/488)) ([8c367b1](https://github.com/momesgin/kickoff-club/commit/8c367b1750de231f29aeb040976f9afa463fa6b9))
* **web:** desktop layouts for My picks, Your leagues and Manage ([#558](https://github.com/momesgin/kickoff-club/issues/558)) ([15e8f75](https://github.com/momesgin/kickoff-club/commit/15e8f751d7b8fd565a0589fe794a2f9af4915418))
* **web:** every new league uses score picks ([#477](https://github.com/momesgin/kickoff-club/issues/477)) ([0165870](https://github.com/momesgin/kickoff-club/commit/0165870dbc499d31aa7c8c31eb3727edc92a2644))
* **web:** fainter background pattern and dark theme by default ([#562](https://github.com/momesgin/kickoff-club/issues/562)) ([b67b20f](https://github.com/momesgin/kickoff-club/commit/b67b20f90606a806143712c5bdeb266683782ca8))
* **web:** give the league page one tab row with picks under each match ([#499](https://github.com/momesgin/kickoff-club/issues/499)) ([bad686b](https://github.com/momesgin/kickoff-club/commit/bad686b4d20db31dbc6a6f807f2fd31b163c804c))
* **web:** league table reloads itself while matches are on and from the next kickoff ([#536](https://github.com/momesgin/kickoff-club/issues/536)) ([a67b594](https://github.com/momesgin/kickoff-club/commit/a67b5947bf2077b278fca697b329778bb3a2f7f5))
* **web:** matchweek switcher on the Results page, bigger arrows, list opens on the selected week ([#547](https://github.com/momesgin/kickoff-club/issues/547)) ([724f534](https://github.com/momesgin/kickoff-club/commit/724f5344e0f8b0668f8ea8e719a9897e7308e362))
* **web:** move the "count in" line into the scoring rules and trim them ([#490](https://github.com/momesgin/kickoff-club/issues/490)) ([14a0fc6](https://github.com/momesgin/kickoff-club/commit/14a0fc66eaf12497d8274d9567ce3e4295d56d17))
* **web:** one pick per player for every league ([#459](https://github.com/momesgin/kickoff-club/issues/459)) ([80bf7b4](https://github.com/momesgin/kickoff-club/commit/80bf7b46ddd346e1427ae30755f70b67c0589116))
* **web:** one reminder email per player for all their leagues ([#460](https://github.com/momesgin/kickoff-club/issues/460)) ([da99e18](https://github.com/momesgin/kickoff-club/commit/da99e18f123165ff8954f76fd84228e6c6d722e3))
* **web:** paged tables and Everyone's picks ([#465](https://github.com/momesgin/kickoff-club/issues/465)) ([716eabe](https://github.com/momesgin/kickoff-club/commit/716eabe39e91f5fc0d5070ee5ed5c6b414328bbf))
* **web:** saved picks tracker with a progress bar at the top of My picks ([#526](https://github.com/momesgin/kickoff-club/issues/526)) ([a022563](https://github.com/momesgin/kickoff-club/commit/a022563aee9a001c7dcc144939cff49241d00ba8))
* **web:** score only on My picks; home/away leagues read Home or Away from the score ([#487](https://github.com/momesgin/kickoff-club/issues/487)) ([5ea4164](https://github.com/momesgin/kickoff-club/commit/5ea4164ab3f86ebc3659029ca6e23bd0932c130a))
* **web:** scores and points on Results, Everyone's picks and the Table ([#476](https://github.com/momesgin/kickoff-club/issues/476)) ([2d4f1c4](https://github.com/momesgin/kickoff-club/commit/2d4f1c42b05ac85a3b20927f170c23ea78138433))
* **web:** show one scoring rule and a note for home or away leagues ([#492](https://github.com/momesgin/kickoff-club/issues/492)) ([bccf1a0](https://github.com/momesgin/kickoff-club/commit/bccf1a07d8887535994c13d4868952f8a0fe2a8b))
* **web:** show starting points as the table before the first round ([#510](https://github.com/momesgin/kickoff-club/issues/510)) ([abf262b](https://github.com/momesgin/kickoff-club/commit/abf262b1fb16299b8087bba182bd6c11ccc5997b))
* **web:** show the most picked scores in big leagues ([#500](https://github.com/momesgin/kickoff-club/issues/500)) ([638e67c](https://github.com/momesgin/kickoff-club/commit/638e67cb19c2c9d7c27ba8794e998449d92c6e27))
* **web:** show the week's points and one home or away note on Results ([#498](https://github.com/momesgin/kickoff-club/issues/498)) ([160246d](https://github.com/momesgin/kickoff-club/commit/160246d472da721744c5c8f6e6bdbd00daa8b805))
* **web:** sign-in page shows the current app screens and says it is free and not for betting ([#538](https://github.com/momesgin/kickoff-club/issues/538)) ([d05573f](https://github.com/momesgin/kickoff-club/commit/d05573f19f9c92fcd253a56517741111026e1907))
* **web:** starting points for players when a league moves to the app ([#457](https://github.com/momesgin/kickoff-club/issues/457)) ([373affb](https://github.com/momesgin/kickoff-club/commit/373affb3f8891d571b77cf328db21e86cd0cc545))
* **web:** team images saved on the team, uploaded from the EPL league ([#512](https://github.com/momesgin/kickoff-club/issues/512)) ([409e664](https://github.com/momesgin/kickoff-club/commit/409e664c52120f261d4b732ec501c1ed1be5d4aa))
* **web:** the app without the pool selector ([#461](https://github.com/momesgin/kickoff-club/issues/461)) ([99764e3](https://github.com/momesgin/kickoff-club/commit/99764e372ff78b21f641b24bb2dd925c27873551))
* **web:** the EPL league, made by Kickoff Club ([#464](https://github.com/momesgin/kickoff-club/issues/464)) ([4b94128](https://github.com/momesgin/kickoff-club/commit/4b94128cdf4fced091e2429a250ac96ddcb9cd0f))
* **web:** the import reads names and points, and makes starting points ([#458](https://github.com/momesgin/kickoff-club/issues/458)) ([f33088f](https://github.com/momesgin/kickoff-club/commit/f33088f1140d850165160c599c5e1f32d5f0c1e4))
* **web:** type the score on My picks, with Home or Away for the friends' league ([#475](https://github.com/momesgin/kickoff-club/issues/475)) ([9be010e](https://github.com/momesgin/kickoff-club/commit/9be010e3ec1d7b5c6916030b5d39097272611387))


### Bug fixes

* **db:** Everyone's EPL starts fresh from Matchweek 17 ([#518](https://github.com/momesgin/kickoff-club/issues/518)) ([1a36b80](https://github.com/momesgin/kickoff-club/commit/1a36b80755bdfb08f3d0cd6bb0c256e1449c5718))
* **db:** let a fresh migrate pass 0028 on Postgres 16 ([#543](https://github.com/momesgin/kickoff-club/issues/543)) ([a6b61ea](https://github.com/momesgin/kickoff-club/commit/a6b61eab9a16a4d39e4d5b4d51c9276fa2572e9c))
* **ui:** bigger team images, league cards that fit on phones, bolder menu dots ([#514](https://github.com/momesgin/kickoff-club/issues/514)) ([f866da3](https://github.com/momesgin/kickoff-club/commit/f866da3f5ad2518f52c83ce3c9cc0fefb1466048))
* **ui:** pick cards drop the lime score border on a tap outside, not the focus ([#545](https://github.com/momesgin/kickoff-club/issues/545)) ([0726497](https://github.com/momesgin/kickoff-club/commit/0726497ce2eb0f582f47f282a1fb5ed57d90848d))
* **web:** no Home/Away line under each pick on My picks ([#519](https://github.com/momesgin/kickoff-club/issues/519)) ([709f406](https://github.com/momesgin/kickoff-club/commit/709f4067fbf4485d902968a4e222d8fbe25d20e8))
* **web:** profile back button returns to the previous page, sign out shows the landing page ([#549](https://github.com/momesgin/kickoff-club/issues/549)) ([0d5ffcd](https://github.com/momesgin/kickoff-club/commit/0d5ffcde8df26888b11de8c3df96880d85b1a57f))


### Performance

* **web:** open sealed picks in batches ([#455](https://github.com/momesgin/kickoff-club/issues/455)) ([fcc38da](https://github.com/momesgin/kickoff-club/commit/fcc38da271c7f38d06181b9ecace7680112880fc))
* **web:** score only the pools and rounds that changed ([#456](https://github.com/momesgin/kickoff-club/issues/456)) ([b989817](https://github.com/momesgin/kickoff-club/commit/b98981706375d0c152dcd7d740932012a6ce5a1a))

## [0.10.0](https://github.com/momesgin/kickoff-club/compare/v0.9.0...v0.10.0) (2026-12-16)


### Features

* make a finished pool read-only and list it under Finished ([#427](https://github.com/momesgin/kickoff-club/issues/427)) ([cf6f3da](https://github.com/momesgin/kickoff-club/commit/cf6f3dabd8fc9f246982a63ae3ee42c7d895879a))
* show when a season is over and email a recap ([#418](https://github.com/momesgin/kickoff-club/issues/418)) ([e057419](https://github.com/momesgin/kickoff-club/commit/e057419f09419a41cfd0c00d2918f6d009b2c988))
* **web:** let a player leave a pool by themselves ([#440](https://github.com/momesgin/kickoff-club/issues/440)) ([d4e11d0](https://github.com/momesgin/kickoff-club/commit/d4e11d0a372ce64f57e3b4d491a44e07214b0787))
* **web:** let the admin delete a pool, with a recap email to players ([#406](https://github.com/momesgin/kickoff-club/issues/406)) ([19754cf](https://github.com/momesgin/kickoff-club/commit/19754cf0158e80f34706095581b71740ce0b6f16))
* **web:** let the admin start the next season with the same players ([#434](https://github.com/momesgin/kickoff-club/issues/434)) ([c418a16](https://github.com/momesgin/kickoff-club/commit/c418a160966625570e93697ee2a4260365c63802))
* **web:** move the encrypted-picks note into the Scoring rules sheet ([#409](https://github.com/momesgin/kickoff-club/issues/409)) ([84696a3](https://github.com/momesgin/kickoff-club/commit/84696a37cce7ab9f7f7c354439f27f61eb8a5391))
* **web:** save each pick as it happens on My picks, no Submit button ([#424](https://github.com/momesgin/kickoff-club/issues/424)) ([8590639](https://github.com/momesgin/kickoff-club/commit/8590639fa7fc462ce92b90457a80b98838fba705))
* **web:** save picks one at a time, with no receipt email ([#422](https://github.com/momesgin/kickoff-club/issues/422)) ([e6646d5](https://github.com/momesgin/kickoff-club/commit/e6646d52b2c2f31753e7418f95ccf01bf37b3be4))
* **web:** show the first few pools on Your pools when there are many ([#416](https://github.com/momesgin/kickoff-club/issues/416)) ([02e891d](https://github.com/momesgin/kickoff-club/commit/02e891d4fb2379015807d4e6eab46c1a448e1c4d))
* **web:** show the matchweek as a centred title at the top of My picks ([#410](https://github.com/momesgin/kickoff-club/issues/410)) ([5214aa2](https://github.com/momesgin/kickoff-club/commit/5214aa2031919dd80e647e82f2b9e9d5455c1fab))
* **web:** simpler result cards, tap a card to see who picked what ([#439](https://github.com/momesgin/kickoff-club/issues/439)) ([d524439](https://github.com/momesgin/kickoff-club/commit/d5244397d3b8e0816bf980856bf894baa05a3833))
* **web:** take the season numbers off the profile page ([#423](https://github.com/momesgin/kickoff-club/issues/423)) ([8703e8a](https://github.com/momesgin/kickoff-club/commit/8703e8ab138fed4ac04c5c5ec4911b003e6a750b))


### Bug fixes

* **ui:** same header size on every wide-screen page ([#426](https://github.com/momesgin/kickoff-club/issues/426)) ([2b1ab5f](https://github.com/momesgin/kickoff-club/commit/2b1ab5f70fd98c781f7dd9c4a82bc96b2da10648))
* **web:** a way back from the Profile sub-pages on wide screens ([#433](https://github.com/momesgin/kickoff-club/issues/433)) ([ab5e636](https://github.com/momesgin/kickoff-club/commit/ab5e636c62d8e6fa22fe82cc639c491d5eb15965))
* **web:** line up the Your pools title with the list on wide screens ([#429](https://github.com/momesgin/kickoff-club/issues/429)) ([e4584fe](https://github.com/momesgin/kickoff-club/commit/e4584fe8da38b292367d2efc7fae7e8942f5dec0))
* **web:** remove the lime edge under the Create a pool steps ([#403](https://github.com/momesgin/kickoff-club/issues/403)) ([d0d6099](https://github.com/momesgin/kickoff-club/commit/d0d60996fd2975b5e2669b141b8f0b3239f4b566))
* **web:** show Live on Results only while a match is on ([#436](https://github.com/momesgin/kickoff-club/issues/436)) ([118dec0](https://github.com/momesgin/kickoff-club/commit/118dec0d2114890dd6f57fc787276abcd698a1ef))
* **web:** space around the empty states on Results and My picks ([#431](https://github.com/momesgin/kickoff-club/issues/431)) ([c7cf728](https://github.com/momesgin/kickoff-club/commit/c7cf7289fa24b8db3e3b46d00861357c325157a8))


### Performance

* **db:** count a player's picks for all pools in one query on Your pools ([#417](https://github.com/momesgin/kickoff-club/issues/417)) ([794569f](https://github.com/momesgin/kickoff-club/commit/794569f379e003d4c388727ed4f8424c23b17313))

## [0.9.0](https://github.com/momesgin/kickoff-club/compare/v0.8.0...v0.9.0) (2026-12-15)


### Features

* **agent:** agent loop with turn and spend limits ([#374](https://github.com/momesgin/kickoff-club/issues/374)) ([a83922e](https://github.com/momesgin/kickoff-club/commit/a83922e4a8e9ddc7511ebe1c8809ef9735ac491c))
* **agent:** model adapter interface and Claude adapter ([#372](https://github.com/momesgin/kickoff-club/issues/372)) ([e0e8165](https://github.com/momesgin/kickoff-club/commit/e0e81651c60444fde24d5c56b82ce07f8c527593))
* **agent:** read tools for one pool ([#376](https://github.com/momesgin/kickoff-club/issues/376)) ([19f2b51](https://github.com/momesgin/kickoff-club/commit/19f2b519ea9f6d6db5688cbad2392176a2022b4d))
* **agent:** write tools that propose, with Approve and Undo ([#378](https://github.com/momesgin/kickoff-club/issues/378)) ([b470482](https://github.com/momesgin/kickoff-club/commit/b470482c1486a2fe9ad075ecb98dd05c20a16997))
* **web:** approve and undo assistant changes ([#385](https://github.com/momesgin/kickoff-club/issues/385)) ([7091ce7](https://github.com/momesgin/kickoff-club/commit/7091ce78f5b85714a0473faad4e23300129ef139))
* **web:** pool assistant route ([#383](https://github.com/momesgin/kickoff-club/issues/383)) ([c8a60c6](https://github.com/momesgin/kickoff-club/commit/c8a60c60f602270b0ae668c0deadbb3bf91a6bd8))
* **web:** pool assistant sheet ([#387](https://github.com/momesgin/kickoff-club/issues/387)) ([c1eed06](https://github.com/momesgin/kickoff-club/commit/c1eed06134ff1a20cca0a62334a125b3957b7182))


### Bug fixes

* **agent:** keep the pool assistant to the pool ([#400](https://github.com/momesgin/kickoff-club/issues/400)) ([a2195f9](https://github.com/momesgin/kickoff-club/commit/a2195f933bf672bdbcf01ec58c5b3ace064d2715))
* **web:** assistant button over the Manage tab on phones ([#391](https://github.com/momesgin/kickoff-club/issues/391)) ([acf9eee](https://github.com/momesgin/kickoff-club/commit/acf9eee942cbf8bed44679e6cac8803b46094c78))
* **web:** assistant sheet title under the status bar in the Home Screen app ([#393](https://github.com/momesgin/kickoff-club/issues/393)) ([6c21710](https://github.com/momesgin/kickoff-club/commit/6c217107cc38cde85cf2a243b10c1d499dd27ca9))
* **web:** assistant sheet with the phone keyboard open ([#389](https://github.com/momesgin/kickoff-club/issues/389)) ([72c871a](https://github.com/momesgin/kickoff-club/commit/72c871a66824aed7dd37e07b43656d385b071577))

## [0.8.0](https://github.com/momesgin/kickoff-club/compare/v0.7.0...v0.8.0) (2026-12-14)


### Features

* **import:** import old picks from a CSV file in any layout ([#245](https://github.com/momesgin/kickoff-club/issues/245)) ([fb7edf1](https://github.com/momesgin/kickoff-club/commit/fb7edf11f0a9b6a9bc704381f41873272003fe05))
* **mcp:** add the Kickoff Club MCP server ([#313](https://github.com/momesgin/kickoff-club/issues/313)) ([8c8910c](https://github.com/momesgin/kickoff-club/commit/8c8910c211e99fb7f631373f357d66e3c28b2233))
* **mcp:** let AI apps like Claude connect to Kickoff Club with OAuth ([#348](https://github.com/momesgin/kickoff-club/issues/348)) ([ae07be9](https://github.com/momesgin/kickoff-club/commit/ae07be9bde06c79e2a98f377e42021b7f27fac35))
* **mcp:** rate limits for AI apps on the MCP endpoint and OAuth ([#355](https://github.com/momesgin/kickoff-club/issues/355)) ([79177dc](https://github.com/momesgin/kickoff-club/commit/79177dc1a03d4037677007ea2b43b27626a6e858))
* **mcp:** show what connected apps read, for 90 days ([#357](https://github.com/momesgin/kickoff-club/issues/357)) ([bd59db9](https://github.com/momesgin/kickoff-club/commit/bd59db9cd591df2427ee11dd7016bf9aa55f2b06))
* **ui:** circles on each pick option with a tick animation ([#325](https://github.com/momesgin/kickoff-club/issues/325)) ([14d76fd](https://github.com/momesgin/kickoff-club/commit/14d76fd34f8557724a8420f78edd19045ba355ef))
* **ui:** fade the header's lime edge out at both ends ([#345](https://github.com/momesgin/kickoff-club/issues/345)) ([0dc9229](https://github.com/momesgin/kickoff-club/commit/0dc92293fb7c3f0dd41480e978b1f607c65cfdfc))
* **ui:** give the pick rows a bit more room ([#329](https://github.com/momesgin/kickoff-club/issues/329)) ([4927fb9](https://github.com/momesgin/kickoff-club/commit/4927fb9ba09d5130f25714b8854221565dd04142))
* **ui:** give the top bar a glow and a lime bottom edge ([#337](https://github.com/momesgin/kickoff-club/issues/337)) ([255f9b8](https://github.com/momesgin/kickoff-club/commit/255f9b85a2bbd9c81c10f8495e166fe6a00ce233))
* **ui:** lighter pool selector, plain date headings, roomier submit bar ([#353](https://github.com/momesgin/kickoff-club/issues/353)) ([996dc31](https://github.com/momesgin/kickoff-club/commit/996dc311c2c0d8a6d0cd9360a7fd5e7ab916ca5c))
* **ui:** make the pool selector bigger and centre it in the phone header ([#343](https://github.com/momesgin/kickoff-club/issues/343)) ([d143140](https://github.com/momesgin/kickoff-club/commit/d143140e647a02d77c37046bd3e39c8a9cbd7bca))
* **ui:** show the picked team as a raised card with a lime edge in dark mode ([#339](https://github.com/momesgin/kickoff-club/issues/339)) ([ced6299](https://github.com/momesgin/kickoff-club/commit/ced629960f9e2932405896b01907087c734a4918))
* **ui:** show the picked team's lime edge on the picked side and fade it in ([#341](https://github.com/momesgin/kickoff-club/issues/341)) ([cc326af](https://github.com/momesgin/kickoff-club/commit/cc326affd584de3f99129b7b02be038616d1a395))
* **web:** close Create a pool with an X and ask before leaving ([#317](https://github.com/momesgin/kickoff-club/issues/317)) ([abccecc](https://github.com/momesgin/kickoff-club/commit/abccecc97761320a212abf5e5f67e5e899cad4f9))
* **web:** show connected AI apps in the profile, with Disconnect ([#351](https://github.com/momesgin/kickoff-club/issues/351)) ([b68c78c](https://github.com/momesgin/kickoff-club/commit/b68c78c04453233140780d164bb2b04e54796a4f))
* **web:** show the email in the Profile header ([#327](https://github.com/momesgin/kickoff-club/issues/327)) ([ebbd64d](https://github.com/momesgin/kickoff-club/commit/ebbd64dc4c096bb6a49fedbcd708b9d4c5d6b208))
* **web:** show the trophy and a coming soon card on the competition step ([#347](https://github.com/momesgin/kickoff-club/issues/347)) ([7d03289](https://github.com/momesgin/kickoff-club/commit/7d032895efd551f568101795f4758621d3dd2994))
* **web:** tap the pool image to change it, with Remove and Save ([#320](https://github.com/momesgin/kickoff-club/issues/320)) ([eb75185](https://github.com/momesgin/kickoff-club/commit/eb7518525c42abb2070dbc5c8e567da6ce71febb))


### Bug fixes

* **web:** add space above the step progress on Create a pool ([#315](https://github.com/momesgin/kickoff-club/issues/315)) ([2593b17](https://github.com/momesgin/kickoff-club/commit/2593b172f9f5c8d3ae2de9f35de4a7b9fda545ba))
* **web:** keep a picked team image as a preview until Save ([#322](https://github.com/momesgin/kickoff-club/issues/322)) ([7fdf1d4](https://github.com/momesgin/kickoff-club/commit/7fdf1d4efe6039cf7ec567cc68a31035d21de3a2))
* **web:** keep the My picks rows 16px from the screen edge ([#331](https://github.com/momesgin/kickoff-club/issues/331)) ([32e2874](https://github.com/momesgin/kickoff-club/commit/32e2874983f16604b70c0e66a5b58a84f237c26d))
* **web:** show the My picks title and matchweek on wide screens ([#333](https://github.com/momesgin/kickoff-club/issues/333)) ([f338136](https://github.com/momesgin/kickoff-club/commit/f3381365b98a1d99f725e8dc6dcae8023e4b297e))


### Documentation

* explain the MCP server, sign-in for AI apps and the spend cap ([#362](https://github.com/momesgin/kickoff-club/issues/362)) ([8ac7132](https://github.com/momesgin/kickoff-club/commit/8ac713256403382b31c849ea7dcedf84c35174a1))

## [0.7.0](https://github.com/momesgin/kickoff-club/compare/v0.6.0...v0.7.0) (2026-12-13)


### Features

* add the Champions League ([#227](https://github.com/momesgin/kickoff-club/issues/227)) ([a8f9845](https://github.com/momesgin/kickoff-club/commit/a8f9845ff3356eee8183a044d809ae16113f97e0))
* give each pool a logo, a trophy by default or an uploaded picture ([#223](https://github.com/momesgin/kickoff-club/issues/223)) ([37e7902](https://github.com/momesgin/kickoff-club/commit/37e79026fb4a2f9de1642936b8ed473f34a72122))
* let admins show team logos in place of shirts ([#213](https://github.com/momesgin/kickoff-club/issues/213)) ([1ac019b](https://github.com/momesgin/kickoff-club/commit/1ac019b0903ee1c0ee4c416252df55a87b46cea2))
* let players set a custom time for the deadline reminder ([#241](https://github.com/momesgin/kickoff-club/issues/241)) ([6b638e9](https://github.com/momesgin/kickoff-club/commit/6b638e9e42a779e5638f2515ca12ba9974128973))
* show the match minute next to a live score ([#248](https://github.com/momesgin/kickoff-club/issues/248)) ([ee5f617](https://github.com/momesgin/kickoff-club/commit/ee5f61724ab0c0f3ccc728c5d8232f8fb26ae98a))
* show the pool logo next to the pool name on every page ([#225](https://github.com/momesgin/kickoff-club/issues/225)) ([7fca204](https://github.com/momesgin/kickoff-club/commit/7fca20450e851baa7d2673e02c2947a174ac0968))
* **ui:** give the pool selector more space and a border ([#268](https://github.com/momesgin/kickoff-club/issues/268)) ([ed0c942](https://github.com/momesgin/kickoff-club/commit/ed0c942ec74c6e038f96af18b60b4641f58e1370))
* **ui:** make the selected SegmentedControl button lime in dark mode ([#278](https://github.com/momesgin/kickoff-club/issues/278)) ([44d0c9f](https://github.com/momesgin/kickoff-club/commit/44d0c9fc0de07fa1509f7a0a5659250ade190357))
* **ui:** put the round badge under the Matchweek title, and say Finished ([#255](https://github.com/momesgin/kickoff-club/issues/255)) ([1c999de](https://github.com/momesgin/kickoff-club/commit/1c999de757b0310ee9f1db19b317f6c1411abb6a))
* **ui:** show the Manage tabs as a segmented control ([#286](https://github.com/momesgin/kickoff-club/issues/286)) ([927c107](https://github.com/momesgin/kickoff-club/commit/927c107ba8b683b2cb6ed587d679d9831c1f27c3))
* **web:** add an Add players button on Members ([#232](https://github.com/momesgin/kickoff-club/issues/232)) ([f8ed3d5](https://github.com/momesgin/kickoff-club/commit/f8ed3d5e975b56371959e8e11d40ddadc2c68bb8))
* **web:** add Create a pool to the pools list in the header ([#306](https://github.com/momesgin/kickoff-club/issues/306)) ([294029a](https://github.com/momesgin/kickoff-club/commit/294029a61723efda703d3f4f6593e8fcace3926a))
* **web:** ask players to install the app after they seal their picks ([#219](https://github.com/momesgin/kickoff-club/issues/219)) ([865c6a8](https://github.com/momesgin/kickoff-club/commit/865c6a835656688bdd597fb3db35bc485e865151))
* **web:** call uploaded pictures images, and make the upload buttons match ([#298](https://github.com/momesgin/kickoff-club/issues/298)) ([85cdbfa](https://github.com/momesgin/kickoff-club/commit/85cdbfa81f2e2b0f33170053e2d7e95ce4426d08))
* **web:** keep the Manage tabs on screen so they slide between pages ([#296](https://github.com/momesgin/kickoff-club/issues/296)) ([53739b5](https://github.com/momesgin/kickoff-club/commit/53739b58bbb754ff5cec1230ec97782afb371970))
* **web:** let the admin remove a member's imported picks, and show changes to points on the Table ([#302](https://github.com/momesgin/kickoff-club/issues/302)) ([feb195a](https://github.com/momesgin/kickoff-club/commit/feb195a1a69ee70391d5b8b4afe53b43c2cce23f))
* **web:** line the round arrows up with the title, circle them, and explain live scores ([#270](https://github.com/momesgin/kickoff-club/issues/270)) ([b7d2a17](https://github.com/momesgin/kickoff-club/commit/b7d2a17815aa4f76b880476a4edaccf0e51faaac))
* **web:** log every admin action on a new Activity tab ([#243](https://github.com/momesgin/kickoff-club/issues/243)) ([de3418a](https://github.com/momesgin/kickoff-club/commit/de3418ac7c00b0c27d81b13a57380fb899c8c866))
* **web:** make the app installable with a manifest and icons ([#217](https://github.com/momesgin/kickoff-club/issues/217)) ([39c0a70](https://github.com/momesgin/kickoff-club/commit/39c0a7053d993f77fa62875ff26fc393d2ebad49))
* **web:** open each pool setting in place on the Settings tab ([#240](https://github.com/momesgin/kickoff-club/issues/240)) ([e30aaad](https://github.com/momesgin/kickoff-club/commit/e30aaad50fd991b8e69b12022ff4b0a664a4e5d7))
* **web:** open the profile details in place, like Manage settings ([#280](https://github.com/momesgin/kickoff-club/issues/280)) ([8565db9](https://github.com/momesgin/kickoff-club/commit/8565db92dd697cff80f298fde71c2690f41102ef))
* **web:** remove the logo rights checkbox from Team logos ([#282](https://github.com/momesgin/kickoff-club/issues/282)) ([182c95d](https://github.com/momesgin/kickoff-club/commit/182c95dee8982243ab712897f94e6774528f3089))
* **web:** same small page title on My picks, Results, Table and Manage ([#258](https://github.com/momesgin/kickoff-club/issues/258)) ([8994e2e](https://github.com/momesgin/kickoff-club/commit/8994e2e903160188911ab3c564735a0f9aa850a5))
* **web:** scoring rules from an info icon on My picks, no pool sections on Profile ([#262](https://github.com/momesgin/kickoff-club/issues/262)) ([a10be9f](https://github.com/momesgin/kickoff-club/commit/a10be9feb3b448d2f78f64819debac9a199a7d7f))
* **web:** show every pool as a small row on Your pools ([#238](https://github.com/momesgin/kickoff-club/issues/238)) ([e7d8ccd](https://github.com/momesgin/kickoff-club/commit/e7d8ccd905c98593b0ba2a7797ac182bdb24646e))
* **web:** show fixed rules as plain text, not settings ([#312](https://github.com/momesgin/kickoff-club/issues/312)) ([032cf8a](https://github.com/momesgin/kickoff-club/commit/032cf8a3647401500df219f895a04029184c0144))
* **web:** upload one image of all team logos ([#220](https://github.com/momesgin/kickoff-club/issues/220)) ([3fb3c06](https://github.com/momesgin/kickoff-club/commit/3fb3c062db98f16d25a1efaacb4975b49239a9e6))


### Bug fixes

* count the live second-half minute from when the second half started ([#264](https://github.com/momesgin/kickoff-club/issues/264)) ([5d2d3a8](https://github.com/momesgin/kickoff-club/commit/5d2d3a8ca861b90ff4ca30698abd04696c88d81b))
* **db:** keep live and finished matches when the provider sends old data ([#252](https://github.com/momesgin/kickoff-club/issues/252)) ([1e000d6](https://github.com/momesgin/kickoff-club/commit/1e000d66f0cfc87bc27c779ea475f95ff88559bb))
* show only the live data the fixtures feed sends ([#266](https://github.com/momesgin/kickoff-club/issues/266)) ([e58e629](https://github.com/momesgin/kickoff-club/commit/e58e629a57b8ccaf6581b163cc36eedefec657ea))
* show the border of the time zone and reminder time fields on iPhone ([#284](https://github.com/momesgin/kickoff-club/issues/284)) ([bdc312d](https://github.com/momesgin/kickoff-club/commit/bdc312d362b96e5beca5463acfd3b92b4e76167a))
* **ui:** give SubTabs the shared motion timing, so the Manage tabs slide ([#304](https://github.com/momesgin/kickoff-club/issues/304)) ([c950943](https://github.com/momesgin/kickoff-club/commit/c950943f782f540df5412eba4f896a0286eb0f9c))
* **ui:** give the Google G the shape of Google's own mark ([#288](https://github.com/momesgin/kickoff-club/issues/288)) ([f058b92](https://github.com/momesgin/kickoff-club/commit/f058b92aa4fb935644c4f93af3447afcefaf93d3))
* **ui:** make the step bars lime ([#230](https://github.com/momesgin/kickoff-club/issues/230)) ([c054714](https://github.com/momesgin/kickoff-club/commit/c0547141186d7bc3d4b3f964a012cb13841da2b8))
* **ui:** show the full leader names on Results ([#310](https://github.com/momesgin/kickoff-club/issues/310)) ([7f73dc1](https://github.com/momesgin/kickoff-club/commit/7f73dc1942053920e22eb0982e3e054a4c8e1e1a))
* **web:** a real element behind the iPhone status bar, so iOS 26+ tints it dark ([#272](https://github.com/momesgin/kickoff-club/issues/272)) ([d037c28](https://github.com/momesgin/kickoff-club/commit/d037c280c65195e7f3baf1b7a8006464ed41b4c6))
* **web:** add a Done button to Invite players after Create a pool ([#300](https://github.com/momesgin/kickoff-club/issues/300)) ([7a0c196](https://github.com/momesgin/kickoff-club/commit/7a0c196102fe6a32067010de60a5b6dcee11ea39))
* **web:** dark theme colour and a dark line under the top bar on iPhone ([#260](https://github.com/momesgin/kickoff-club/issues/260)) ([a10b2d2](https://github.com/momesgin/kickoff-club/commit/a10b2d27f70af5a6a7154f6116805bdddea49059))
* **web:** give the Manage sub-pages a back arrow on phones ([#234](https://github.com/momesgin/kickoff-club/issues/234)) ([bc6e674](https://github.com/momesgin/kickoff-club/commit/bc6e674a106a3f3bf476e07e83bbafafbf7adc3f))
* **web:** keep the bottom nav on screen after reopening the iPhone app ([#250](https://github.com/momesgin/kickoff-club/issues/250)) ([401b41b](https://github.com/momesgin/kickoff-club/commit/401b41b186f79643564b611c6824216862e6e562))
* **web:** line up the Manage tabs with the cards below ([#294](https://github.com/momesgin/kickoff-club/issues/294)) ([b3d91f0](https://github.com/momesgin/kickoff-club/commit/b3d91f02769c2835124a80bec61aa4e43acc47bf))
* **web:** line up the team image with its team picker ([#308](https://github.com/momesgin/kickoff-club/issues/308)) ([a19e3f8](https://github.com/momesgin/kickoff-club/commit/a19e3f84b5a2ea1fcb94f66e20c9db0959801205))
* **web:** move the header out of the iOS 27 blur under the status bar ([#274](https://github.com/momesgin/kickoff-club/issues/274)) ([6ab62fc](https://github.com/momesgin/kickoff-club/commit/6ab62fc8f4d792015aac71501c139459050e5db7))
* **web:** open the WhatsApp app from Invite players on phones ([#221](https://github.com/momesgin/kickoff-club/issues/221)) ([2caec39](https://github.com/momesgin/kickoff-club/commit/2caec39d963f0c159e14fdb5461ea0f67229df13))
* **web:** show a match as live at its kickoff time, and reload twice a minute ([#256](https://github.com/momesgin/kickoff-club/issues/256)) ([92825f5](https://github.com/momesgin/kickoff-club/commit/92825f566ae041c2acc0521bfd8b06c1307126a9))
* **web:** update live scores when a pool page opens during a match ([#246](https://github.com/momesgin/kickoff-club/issues/246)) ([c20366e](https://github.com/momesgin/kickoff-club/commit/c20366ea669866c4e4e1020a182b12f8f4691149))


### Reverts

* deploy every branch on Vercel again (undo [#276](https://github.com/momesgin/kickoff-club/issues/276)) ([#290](https://github.com/momesgin/kickoff-club/issues/290)) ([cfb7d26](https://github.com/momesgin/kickoff-club/commit/cfb7d26c672856cb1c715f44a386b97baf4c76f8))
* take the Champions League out for now ([#228](https://github.com/momesgin/kickoff-club/issues/228)) ([ae1f09b](https://github.com/momesgin/kickoff-club/commit/ae1f09b86f992401114f96bf6d80b7f5526082f1))

## [0.6.0](https://github.com/momesgin/kickoff-club/compare/v0.5.0...v0.6.0) (2026-12-12)


### Features

* **ui:** bounce the first team pick in a match ([#197](https://github.com/momesgin/kickoff-club/issues/197)) ([7448b7d](https://github.com/momesgin/kickoff-club/commit/7448b7d1b9f3d5b7e908348dcaa59481f8a879e6))
* **ui:** pulse the file row thumbnail while it is read ([#178](https://github.com/momesgin/kickoff-club/issues/178)) ([d39a220](https://github.com/momesgin/kickoff-club/commit/d39a2200fd75e29333504e456f3430de993197ff))
* **ui:** slide the chosen option like the team pick ([#194](https://github.com/momesgin/kickoff-club/issues/194)) ([dd09f91](https://github.com/momesgin/kickoff-club/commit/dd09f91ef9aaa8c19b1bc641d639f0361712000b))
* **web:** device note under Email me my picks ([#199](https://github.com/momesgin/kickoff-club/issues/199)) ([6e79025](https://github.com/momesgin/kickoff-club/commit/6e79025feabe5321094975f6a24c89e7e9b5f057))
* **web:** explain how it works beside or under the empty Your pools ([#214](https://github.com/momesgin/kickoff-club/issues/214)) ([eef9fcc](https://github.com/momesgin/kickoff-club/commit/eef9fcc3ec51565f5a5b4bbd2efcc31597cd86e2))
* **web:** icons on buttons, and the WhatsApp logo ([#203](https://github.com/momesgin/kickoff-club/issues/203)) ([3dfe755](https://github.com/momesgin/kickoff-club/commit/3dfe755cc0d8f903be6d8bb0538f5460e42bca91))
* **web:** icons on the sign-in buttons ([#200](https://github.com/momesgin/kickoff-club/issues/200)) ([a088c04](https://github.com/momesgin/kickoff-club/commit/a088c04d849e49d54d229a407fdbc95c1fc6620f))
* **web:** landing page with app previews that follows the theme ([#205](https://github.com/momesgin/kickoff-club/issues/205)) ([a1eec33](https://github.com/momesgin/kickoff-club/commit/a1eec33fcf0b1a8d699fc308c925c57c6c8d1bf5))
* **web:** open the email field inline on the landing page ([#201](https://github.com/momesgin/kickoff-club/issues/201)) ([b2b6c44](https://github.com/momesgin/kickoff-club/commit/b2b6c44c56996c2e347d3542a728581508bec11a))
* **web:** open the join field on Your pools ([#210](https://github.com/momesgin/kickoff-club/issues/210)) ([69b378f](https://github.com/momesgin/kickoff-club/commit/69b378f691143fd472c923376ffe431d202fb851))
* **web:** show a loading spinner while the invite QR code loads ([#191](https://github.com/momesgin/kickoff-club/issues/191)) ([67091e6](https://github.com/momesgin/kickoff-club/commit/67091e6ef11b75c892283558ea0b21cc924a966d))
* **web:** show an example pool name in the Pool name field ([#185](https://github.com/momesgin/kickoff-club/issues/185)) ([75869f5](https://github.com/momesgin/kickoff-club/commit/75869f57f6d0bb07a496fc4b76500413a19926d2))
* **web:** show the running version under Sign out and at /api/version ([#131](https://github.com/momesgin/kickoff-club/issues/131)) ([1b5503b](https://github.com/momesgin/kickoff-club/commit/1b5503bb842699ed5529b3ee9186f430cbb6b962))
* **web:** use the logo as the favicon and home screen icon ([#196](https://github.com/momesgin/kickoff-club/issues/196)) ([7781379](https://github.com/momesgin/kickoff-club/commit/77813790f6910c70d5b80eabf5b88c1bc943dc62))


### Bug fixes

* **email:** log why an email was refused, and how to fix it ([#193](https://github.com/momesgin/kickoff-club/issues/193)) ([3ffa287](https://github.com/momesgin/kickoff-club/commit/3ffa2873de5d9bc13d4abd485f63d1773091f6fd))
* **ui:** centre the pool card stats ([#177](https://github.com/momesgin/kickoff-club/issues/177)) ([d35f7ee](https://github.com/momesgin/kickoff-club/commit/d35f7eee2e26e1a978422552c943dfae17fa6f33))
* **ui:** centre the stepper number and add a row layout ([#175](https://github.com/momesgin/kickoff-club/issues/175)) ([17eee62](https://github.com/momesgin/kickoff-club/commit/17eee621f0a5c2c4b6ac13b0b7cd30895a2d6336))
* **ui:** edge the header in dark mode and enlarge the header avatar ([#181](https://github.com/momesgin/kickoff-club/issues/181)) ([7024030](https://github.com/momesgin/kickoff-club/commit/70240305b95f2cce0e02f7bbe57379692c717d91))
* **ui:** follow the dark theme on storybook docs pages ([#176](https://github.com/momesgin/kickoff-club/issues/176)) ([c53a951](https://github.com/momesgin/kickoff-club/commit/c53a9512523b5e2cd5fb04ccb35702eb897e7d7a))
* **ui:** make the step title bigger so it reads at a glance ([#187](https://github.com/momesgin/kickoff-club/issues/187)) ([9829e67](https://github.com/momesgin/kickoff-club/commit/9829e6758ff3bcacbb32c8e8ea7ba04ee88e1fa5))
* **ui:** outline the chosen option card in lime in dark mode ([#186](https://github.com/momesgin/kickoff-club/issues/186)) ([57352eb](https://github.com/momesgin/kickoff-club/commit/57352eba1a74ffa8d8ace6873d29b6660d5ba8d6))
* **ui:** show the bottom nav on its docs page and use a cog for manage ([#179](https://github.com/momesgin/kickoff-club/issues/179)) ([00acd10](https://github.com/momesgin/kickoff-club/commit/00acd10d95c03f7fee6481f1387e621c9b96aea7))
* **ui:** stop the page showing under the bottom nav on a fast scroll ([#180](https://github.com/momesgin/kickoff-club/issues/180)) ([7ffa46b](https://github.com/momesgin/kickoff-club/commit/7ffa46b4902ef7b47374241abc11ee28c81fa7ee))
* **ui:** thin border around the switch and its knob ([#198](https://github.com/momesgin/kickoff-club/issues/198)) ([526f0b3](https://github.com/momesgin/kickoff-club/commit/526f0b33ac4ec005468ab6ecad8da6ea598befc5))
* use 16px text in fields so iOS doesn't zoom the page ([#183](https://github.com/momesgin/kickoff-club/issues/183)) ([3f26dad](https://github.com/momesgin/kickoff-club/commit/3f26dadd90c32c3c87186a018c803854b6abd8c6))
* **web:** keep shirt colours after a page refresh ([#188](https://github.com/momesgin/kickoff-club/issues/188)) ([930936e](https://github.com/momesgin/kickoff-club/commit/930936e3b6f0135167072bfd9461433964a7998e))
* **web:** keep the loading spinner under the invite QR code ([#206](https://github.com/momesgin/kickoff-club/issues/206)) ([e3ba6ac](https://github.com/momesgin/kickoff-club/commit/e3ba6acbc978d89e3fa8ecee1bc7132ca23144c4))
* **web:** keep the top bar while a page loads and centre an animated spinner ([#182](https://github.com/momesgin/kickoff-club/issues/182)) ([7da07b8](https://github.com/momesgin/kickoff-club/commit/7da07b8c440eb42210f18048e6bd857551a75a8a))
* **web:** keep Update picks off until a pick changes ([#207](https://github.com/momesgin/kickoff-club/issues/207)) ([59503cb](https://github.com/momesgin/kickoff-club/commit/59503cbc421ba460d31c15e6c228c4c49938e18f))
* **web:** let the browser offer the player's own name and email ([#184](https://github.com/momesgin/kickoff-club/issues/184)) ([8ec8a2a](https://github.com/momesgin/kickoff-club/commit/8ec8a2a0f564aa53936dda82ebb4df79a49f484e))
* **web:** lime text cursor in dark mode ([#208](https://github.com/momesgin/kickoff-club/issues/208)) ([ccd440d](https://github.com/momesgin/kickoff-club/commit/ccd440de861fdddb70afa099abee3a0acd63302d))
* **web:** make the landing logo bigger and keep the phone screens inside the page ([#216](https://github.com/momesgin/kickoff-club/issues/216)) ([d710722](https://github.com/momesgin/kickoff-club/commit/d710722e614784d74448ecd29fa3f12568ea1dfb))
* **web:** show the app header on Create a pool on wide screens ([#192](https://github.com/momesgin/kickoff-club/issues/192)) ([753612e](https://github.com/momesgin/kickoff-club/commit/753612e7bc4870f7123dfe0e3d1fb3d535100cb8))
* **web:** smaller page titles on phones ([#190](https://github.com/momesgin/kickoff-club/issues/190)) ([6f61432](https://github.com/momesgin/kickoff-club/commit/6f614320653c629971988a56f10cf106ecf6692f))


### Documentation

* explain how to choose a region for Vercel and Neon ([#189](https://github.com/momesgin/kickoff-club/issues/189)) ([59e3726](https://github.com/momesgin/kickoff-club/commit/59e37269eca108db229328bf2a93d94e78bb4287))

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
