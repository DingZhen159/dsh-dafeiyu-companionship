# Third-party notices

This plugin is a new, independent decoration ("dsh-companionship").
It reuses the same community character and animation assets as `@local/dsh-fatfish-tank`,
under the terms below. Dafeiyu / whale-girl is a community-created character and is **not**
an official DeepSeek character or brand.

## Character artwork (CC BY-NC-SA 4.0)

- Character: 大肥鱼 / 鲸鱼娘 (Dafeiyu / whale-girl), community-created Q-style character.
- License: Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International
  (CC BY-NC-SA 4.0) — https://creativecommons.org/licenses/by-nc-sa/4.0/
- Front sprite source: [RYANFFY/deepseek-dafeiyu-pet](https://github.com/RYANFFY/deepseek-dafeiyu-pet)
  (`sprites/正面_306.png`, commit `729164b077db53cd73924c9fce3ade0eb8ecbdb8`), object-licensed MIT;
  the character artwork itself is used under CC BY-NC-SA 4.0.
- Further references and authorship notes: [PC2005-cloud/dsh-pet](https://github.com/PC2005-cloud/dsh-pet)
  (`README` character-license section) and [TreapGoGo/deepseek-whale-girl](https://github.com/TreapGoGo/deepseek-whale-girl).
- Modifications in this plugin: the front sprite is embedded as a base64 PNG data URI in `client.js`
  and played at about 56 px height; `assets/dafeiyu-front.png` is an unmodified copy. The plugin
  icon `icon.png` derives from the same head crop and adds an amber clock badge. All adapted
  artwork remains under CC BY-NC-SA 4.0.

## Action animations (CC BY-NC-SA 4.0)

- Source: [luweiyabo/dsh-whale-pet](https://github.com/luweiyabo/dsh-whale-pet) (repository code MIT),
  files `assets/thumb/clicks/happy_hop.webm`, `assets/thumb/food/eating_rice.webm`,
  `assets/thumb/work/coding.webm`, `assets/thumb/daily/sleepy_yawn.webm`
  (commit `f3b964f1e37c10cb9749b9b9ec1ac804f1927b2e`).
- Originals are kept unchanged under `assets/animations/`; the same four transparent WebM clips are
  embedded as base64 data URIs inside `client.js` for the pet's reactions and idle routines.
  These adaptations are shared under CC BY-NC-SA 4.0.

## Code

The plugin's own Host/Client code, CSS, locale dictionaries, and interaction design are released
under the MIT License in `LICENSE`.

Do not use the character artwork or adapted assets commercially or imply endorsement by DeepSeek,
the character's authors, or the upstream repositories.
