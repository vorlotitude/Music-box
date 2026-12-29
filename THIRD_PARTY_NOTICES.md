# Third-Party Software & Asset Notices / 第三方开源组件与字体许可声明

Game Music Box incorporates or bundles the following third-party open-source software, fonts, UI shaders, and helper binaries. We gratefully acknowledge their authors and include all required copyright notices and license texts below.

---

## 1. Runtime & Application Platform

- **Electron** — MIT License (Copyright (c) Electron contributors / GitHub Inc.)
- **Chromium** — BSD-3-Clause & other open-source licenses. Full Chromium third-party license attributions are distributed alongside the installed application in `LICENSES.chromium.html` and `LICENSE` in the installation directory.
- **Node.js** — MIT License (Copyright Node.js contributors)

## 2. Helper Binary (`resources/elevate.exe`)

- **Elevate (`elevate.exe`)** — Copyright (c) 2007 Johannes Passing (redistributed via `electron-builder` solely to trigger standard Windows UAC elevation during per-machine installer updates). Licensed under the **MIT License**.

## 3. Incorporated Open-Source UI / WebGL Glass Components (`src/components/liquid-glass/`)

The WebGL2 glass surface renderer and DOM snapshot utilities (`src/components/liquid-glass/dom-snapshot.ts`, `engine.ts`, `glass-layer.tsx`) incorporate or adapt code and optical constants from the following MIT-licensed open-source projects:

- **`bilalgursen/liquid-glass`** (`https://github.com/bilalgursen/liquid-glass`) — Copyright (c) Bilal Gursen / contributors — **MIT License**
- **`0kzh/glisse`** (`https://github.com/0kzh/glisse`) — Copyright (c) 0kzh / contributors — **MIT License**
- **`Glass-HQ/liquid-glass`** (`https://github.com/Glass-HQ/liquid-glass`) — Copyright (c) Glass-HQ / contributors — **MIT License**
- **`iyinchao/liquid-glass-studio`** (`https://github.com/iyinchao/liquid-glass-studio`) — Copyright (c) iyinchao / contributors — **MIT License**

## 4. Bundled Runtime & Renderer npm Packages

### 4.1 Direct Runtime Dependencies
| Package | License |
| --- | --- |
| `react`, `react-dom` | MIT |
| `react-router-dom` | MIT |
| `styled-components` | MIT |
| `howler` | MIT |
| `zustand` | MIT |
| `uuid` | MIT |
| `dayjs` | MIT |
| `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | MIT |
| `lucide-react` | ISC |
| `electron-updater` | MIT |
| `express`, `cors` (declared dependencies) | MIT |

### 4.2 Bundled `electron-updater` Transitive Dependencies (`electron-builder.config.js`)
| Package | License |
| --- | --- |
| `builder-util-runtime`, `fs-extra`, `js-yaml`, `lazy-val`, `lodash.escaperegexp`, `lodash.isequal`, `tiny-typed-emitter`, `debug`, `jsonfile`, `ms`, `universalify` | MIT |
| `semver`, `graceful-fs`, `at-least-node` | **ISC** |
| `argparse` | **Python-2.0** |
| `sax` | **BlueOak-1.0.0** |

### 4.3 Bundled Renderer Transitive Dependencies (Vite Bundle)
| Package | License |
| --- | --- |
| `@dnd-kit/accessibility`, `@emotion/is-prop-valid`, `@emotion/memoize`, `@remix-run/router`, `react-router`, `stylis`, `csstype`, `camelize`, `css-to-react-native`, `postcss-value-parser`, `js-tokens`, `loose-envify`, `scheduler`, `shallowequal`, `tslib` | MIT |

---

## 5. Required License Texts

### 5.1 MIT License (Applies to all MIT components listed above)
```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### 5.2 ISC License (`lucide-react`, `semver`, `graceful-fs`, `at-least-node`)
```text
Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT).
All other copyright (c) for Lucide are held by Lucide Contributors 2022.
Copyright (c) Isaac Z. Schlueter and Contributors (semver, graceful-fs).
Copyright (c) Ryan Zimmerman (at-least-node).

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

### 5.3 Blue Oak Model License Version 1.0.0 (`sax`)
Source URL: `https://blueoakcouncil.org/license/1.0.0`

```text
Blue Oak Model License
Version 1.0.0

Purpose
This license gives everyone as much permission to work with this software as
possible, while protecting contributors from liability.

Acceptance
In order to receive this license, you must agree to its rules. The rules of
this license are both obligations under that agreement and conditions to your
license. You must not do anything with this software that triggers a rule that
you cannot or will not follow.

Copyright
Each contributor licenses you to do everything with this software that would
otherwise infringe that contributor's copyright in it.

Notices
You must ensure that everyone who gets a copy of any part of this software from
you, with or without changes, also gets the text of this license or a link to
<https://blueoakcouncil.org/license/1.0.0>.

Excuse
If anyone notifies you in writing that you have not complied with Notices, you
can keep your license by taking all practical steps to comply within 30 days
after the notice. If you do not do so, your license ends immediately.

Patent
Each contributor licenses you to do everything with this software that would
otherwise infringe any patent claims they can license or become able to license.

Reliability
No contributor can revoke this license.

No Liability
As far as the law allows, this software comes as is, without any warranty or
condition, and no contributor will be liable to anyone for any damages related
to this software or this license, under any kind of legal claim.
```

### 5.4 Python Software Foundation License Version 2 (`argparse`, `Python-2.0`)
```text
PYTHON SOFTWARE FOUNDATION LICENSE VERSION 2
--------------------------------------------
1. This LICENSE AGREEMENT is between the Python Software Foundation ("PSF"), and
the Individual or Organization ("Licensee") accessing and otherwise using this
software ("Python") in source or binary form and its associated documentation.
2. Subject to the terms and conditions of this License Agreement, PSF hereby
grants Licensee a nonexclusive, royalty-free, world-wide license to reproduce,
analyze, test, perform and/or display publicly, prepare derivative works,
distribute, and otherwise use Python alone or in any derivative version,
provided, however, that PSF's License Agreement and PSF's notice of copyright,
i.e., "Copyright (c) 2001-2024 Python Software Foundation; All Rights Reserved"
are retained in Python alone or in any derivative version prepared by Licensee.
3. In the event Licensee prepares a derivative work that is based on or
incorporates Python or any part thereof, and wants to make the derivative work
available to others as provided herein, then Licensee hereby agrees to include
in any such work a brief summary of the changes made to Python.
4. PSF is making Python available to Licensee on an "AS IS" basis. PSF MAKES NO
REPRESENTATIONS OR WARRANTIES, EXPRESS OR IMPLIED. BY WAY OF EXAMPLE, BUT NOT
LIMITATION, PSF MAKES NO AND DISCLAIMS ANY REPRESENTATION OR WARRANTY OF
MERCHANTABILITY OR FITNESS FOR ANY PARTICULAR PURPOSE OR THAT THE USE OF PYTHON
WILL NOT INFRINGE ANY THIRD PARTY RIGHTS.
5. PSF SHALL NOT BE LIABLE TO LICENSEE OR ANY OTHER USERS OF PYTHON FOR ANY
INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES OR LOSS AS A RESULT OF MODIFYING,
DISTRIBUTING, OR OTHERWISE USING PYTHON, OR ANY DERIVATIVE THEREOF, EVEN IF
ADVISED OF THE POSSIBILITY THEREOF.
```
(Full `argparse` license file is available in the Python Software Foundation License 2.0 specification: `https://opensource.org/licenses/Python-2.0`.)

---

## 6. Bundled Fonts (`src/assets/fonts/`) — SIL Open Font License 1.1

Game Music Box bundles webfont subsets of **Inter** and **Sora** for offline rendering:

- **Inter** — Copyright 2020 The Inter Project Authors (`https://github.com/rsms/inter`), with Reserved Font Name `Inter`.
- **Sora** — Copyright 2020 The Sora Project Authors (`https://github.com/sora-xor/sora-font`), with Reserved Font Name `Sora`.

Both fonts are licensed under the **SIL Open Font License, Version 1.1**:

```text
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the Copyright
Holder. This restriction only applies to the primary font name as
represented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the copyright and authorship
of the Font Software or with the explicit written permission of the
Copyright Holder(s).

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the fonts or their derivatives.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, SPECIAL,
INCIDENTAL, OR CONSEQUENTIAL DAMAGES, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE USE
OR INABILITY TO USE THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE
FONT SOFTWARE.
```

---

## 7. Project-Bundled UI Cover Artwork (`src/assets/covers/`)

The six decorative cover placeholders (`cover-ace.png`, `cover-clutch.jpg`, `cover-meme.jpg`, `cover-mirage.png`, `cover-prism.png`, `cover-twilight.png`) are decorative UI visuals bundled solely as generic placeholder graphics for music boxes. They do not depict third-party game screenshots, logos, or commercial album art. If any party believes any visual asset conflicts with their rights, please contact the repository via GitHub Issues (`https://github.com/vorlotitude/Music-box/issues`).

---

## 8. Third-Party Drivers & External Software (NOT Bundled)

Game Music Box does **not** bundle VB-Audio CABLE, VoiceMeeter, Steam, Counter-Strike 2, Riot Client, League of Legends, or VALORANT. Any optional third-party virtual audio driver is downloaded, licensed, and installed independently by the user under its respective vendor's terms.
