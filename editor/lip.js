/* Words and voice -> mouth. Letters to sounds, sounds matched to a recording, sounds to mouth shapes. All offline.
   Letter rules follow the public-domain NRL rules (Elovitz et al., 1976); the sound model is our own (src/train_lip.mjs). */
"use strict";
const Lip = (() => {
  const PH = "sil AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH".split(" "), PI = Object.fromEntries(PH.map((p, i) => [p, i]));

  /* ---- letters to sounds: left[letters]right=sounds; # vowels, : any consonants, ^ one consonant, . voiced, + front vowel, % ending, _ word edge ---- */
  const RULES = `
_[A]_=AH|[AA]=AA|_[ARE]_=AA R|_[AR]O=AH R|[AR]#=EH R|^[AS]#=EY S|[A]WA=AH|[AW]=AO|_:[ANY]=EH N IY|[A]^+#=EY|#:[ALLY]=AH L IY|_[AL]#=AH L|[AGAIN]=AH G EH N|#:[AG]E=IH JH|[A]^+:#=AE|_:[A]^+_=EY|[A]^%=EY|_[ARR]=AH R|[ARR]=AE R|_:[AR]_=AA R|[AR]_=ER|[AR]=AA R|[AIR]=EH R|[AI]=EY|[AY]=EY|[AU]=AO|#:[AL]_=AH L|#:[ALS]_=AH L Z|[ALK]=AO K|[AL]^=AO L|_:[ABLE]=EY B AH L|[ABLE]=AH B AH L|[ANG]+=EY N JH|[A]=AE
_[BE]^#=B IH|[BEING]=B IY IH NG|_[BOTH]_=B OW TH|_[BUS]#=B IH Z|[BUIL]=B IH L|M[B]_=|B[B]=|[B]=B
_[CH]^=K|^E[CH]=K|[CH]=CH|_S[CI]#=S AY|[CI]A=SH|[CI]O=SH|[CI]EN=SH|[C]+=S|[CK]=K|[COM]%=K AH M|C[C]=|[C]=K
#:[DED]_=D IH D|.E[D]_=D|#:^E[D]_=T|_[DE]^#=D IH|_[DOW]=D AW|[DU]A=JH UW|D[D]=|[DGE]=JH|[D]=D
#:[E]_=|':^[E]_=|_:[E]_=IY|#[ED]_=D|T[E]D_=IH|D[E]D_=IH|#:[E]D_=|[EV]ER=EH V|[E]^%=IY|[ERI]#=IY R IY|[ERI]=EH R IH|#:[ER]#=ER|[ER]#=EH R|[ER]=ER|_[EVEN]=IY V IH N|#:[E]W=|T[EW]=UW|S[EW]=UW|R[EW]=UW|D[EW]=UW|L[EW]=UW|N[EW]=UW|[EW]=Y UW|[E]O=IY|S[ES]_=IH Z|C[ES]_=IH Z|G[ES]_=IH Z|Z[ES]_=IH Z|X[ES]_=IH Z|CH[ES]_=IH Z|SH[ES]_=IH Z|#:[E]S_=|#:[ELY]_=L IY|#:[EMENT]=M EH N T|[EFUL]=F UH L|[EE]=IY|[EARN]=ER N|_[EAR]^=ER|[EAD]=EH D|#:[EA]_=IY AH|[EA]SU=EH|[EA]=IY|[EIGH]=EY|[EI]=IY|_[EYE]=AY|[EY]=IY|[EU]=Y UW|[E]=EH
[FUL]=F UH L|F[F]=|[F]=F
[GIV]=G IH V|_[G]I^=G|[GE]T=G EH|SU[GGES]=G JH EH S|[GG]=G|_B#[G]=G|[G]+=JH|[GREAT]=G R EY T|#[GH]=|_[GH]=G|_[G]N=|[G]=G
_[HAV]=HH AE V|_[HERE]=HH IY R|_[HOUR]=AW ER|[HOW]=HH AW|[H]#=HH|[H]=
_[IN]=IH N|_[I]_=AY|[IN]D=AY N|[IER]=IY ER|#:R[IED]=IY D|[IED]_=AY D|[IEN]=IY EH N|[IE]T=AY EH|_:[I]%=AY|[I]%=IY|[IE]=IY|[I]^+:#=IH|[IR]#=AY R|[IZ]%=AY Z|[IS]%=AY Z|[I]D%=AY|+^[I]^+=IH|[I]T%=AY|#:^[I]^+=IH|[I]^+=AY|[IR]=ER|[IGH]=AY|[ILD]=AY L D|[IGN]_=AY N|[IGN]^=AY N|[IGN]%=AY N|[IQUE]=IY K|[ING]=IH NG|[I]=IH
[J]=JH
_[K]N=|K[K]=|[K]=K
[LO]C#=L OW|L[L]=|#:^[L]%=AH L|[LEAD]=L IY D|[L]=L
[MOV]=M UW V|M[M]=|[M]=M
E[NG]+=N JH|[NG]R=NG G|[NG]#=NG G|[NGL]%=NG G AH L|[NG]=NG|[NK]=NG K|_[NOW]_=N AW|N[N]=|[N]=N
[OF]_=AH V|[OROUGH]=ER OW|#:[OR]_=ER|#:[ORS]_=ER Z|[OR]=AO R|_[ONE]=W AH N|[OWN]=OW N|[OW]=OW|_[OVER]=OW V ER|[OV]=AH V|[O]^%=OW|[O]^EN=OW|[O]^I#=OW|[OL]D=OW L|[OUGHT]=AO T|[OUGH]=AH F|_[OU]=AW|H[OU]S#=AW|[OUS]=AH S|[OUR]=AO R|[OULD]=UH D|^[OU]^L=AH|[OUP]=UW P|[OU]=AW|[OY]=OY|[OING]=OW IH NG|[OI]=OY|[OOR]=AO R|[OOK]=UH K|[OOD]=UH D|[OO]=UW|[O]E=OW|[O]_=OW|[OA]=OW|_[ONLY]=OW N L IY|_[ONCE]=W AH N S|[ON'T]=OW N T|C[O]N=AA|[O]NG=AO|_^:[O]N=AH|I[ON]=AH N|#:[ON]_=AH N|#^[ON]=AH N|[O]ST_=OW|[OF]^=AO F|[OTHER]=AH DH ER|[OSS]_=AO S|#:^[OM]=AH M|[O]=AA
[PH]=F|[PEOP]=P IY P|[POW]=P AW|[PUT]_=P UH T|_[P]S=|P[P]=|[P]=P
[QUAR]=K W AO R|[QU]=K W|[Q]=K
_[RE]^#=R IY|R[R]=|[RH]=R|[R]=R
[SH]=SH|#[SION]=ZH AH N|[SOME]=S AH M|#[SUR]#=ZH ER|[SUR]#=SH ER|#[SU]#=ZH UW|#[SSU]#=SH UW|#[SED]_=Z D|#[S]#=Z|[SAID]=S EH D|^[SION]=SH AH N|[S]S=|.[S]_=Z|#:.E[S]_=Z|#:^##[S]_=Z|#:^#[S]_=S|U[S]_=S|_:#[S]_=Z|_[SCH]=S K|[S]C+=|#[SM]=Z M|#[SN]'=Z AH N|[STLE]=S AH L|[S]=S
[THER]=DH ER|[TH]_=TH|[THE]_=DH|[TH]=TH|#:[TED]_=T IH D|S[TI]#N=CH|[TI]O=SH|[TI]A=SH|[TIEN]=SH AH N|[TUR]#=CH ER|[TU]A=CH UW|T[T]=|[TCH]=CH|[T]=T
_[UN]I=Y UW N|_[UN]=AH N|_[UPON]=AH P AO N|T[UR]#=UH R|S[UR]#=UH R|R[UR]#=UH R|D[UR]#=UH R|L[UR]#=UH R|[UR]#=Y UH R|[UR]=ER|[U]^_=AH|[U]^^=AH|[UY]=AY|_G[U]#=|G[U]%=|G[U]#=W|#N[U]=Y UW|T[U]=UW|S[U]=UW|R[U]=UW|D[U]=UW|L[U]=UW|Z[U]=UW|N[U]=UW|J[U]=UW|CH[U]=UW|SH[U]=UW|[U]=Y UW
[VIEW]=V Y UW|[V]=V
[WA]S=W AA|[WA]T=W AA|[WHOL]=HH OW L|[WHO]=HH UW|[WH]=W|[WAR]=W AO R|[WOR]^=W ER|_[WR]=R|[W]=W
_[X]=Z|[X]=K S
_[Y]=Y|#:^[Y]_=IY|#:^[Y]I=IY|_:[Y]_=AY|_:[Y]#=AY|_:[Y]^+:#=IH|_:[Y]^#=AY|[Y]=IH
Z[Z]=|[Z]=Z`.trim().split("\n").map(l => l.split("|").map(r => { const m = /^(.*?)\[(.+?)\](.*?)=(.*)$/.exec(r); return [m[1], m[2], m[3], m[4] ? m[4].split(" ") : []]; }));
  const BY = {}; RULES.forEach((r, i) => BY[String.fromCharCode(65 + i)] = r);
  const V = "AEIOUY", isV = c => c && V.includes(c), isC = c => c && /[A-Z]/.test(c) && !V.includes(c);
  function side(pat, s, i, dir) { // walk the pattern away from the letters being read
    const p = dir > 0 ? [...pat] : [...pat].reverse();
    for (let k = 0; k < p.length; k++) {
      const q = p[k], c = s[i];
      if (q === "_") { if (c && /[A-Z]/.test(c)) return false; }
      else if (q === "#") { if (!isV(c)) return false; while (isV(s[i])) i += dir; }
      else if (q === ":") { while (isC(s[i])) i += dir; }
      else if (q === "^") { if (!isC(c)) return false; i += dir; }
      else if (q === ".") { if (!c || !"BDGJLMNRVWZ".includes(c)) return false; i += dir; }
      else if (q === "+") { if (!c || !"EIY".includes(c)) return false; i += dir; }
      else if (q === "%") { const m = /^(ER|ES|ED|ING|ELY|E)(?![A-Z])/.exec(s.slice(i)); if (!m) return false; i += m[1].length; }
      else { if (c !== q) return false; i += dir; }
    }
    return true;
  }
  const EXC = {}; `the DH AH|a AH|an AE N|and AE N D|to T UW|too T UW|two T UW|of AH V|off AO F|you Y UW|your Y AO R|yours Y AO R Z|you're Y AO R|i AY|i'm AY M|i'll AY L|i've AY V|i'd AY D|we W IY|we're W IH R|we'll W IY L|we've W IY V|he HH IY|she SH IY|me M IY|my M AY|be B IY|been B IH N|is IH Z|was W AH Z|were W ER|are AA R|am AE M|do D UW|does D AH Z|doesn't D AH Z AH N T|don't D OW N T|did D IH D|didn't D IH D AH N T|done D AH N|isn't IH Z AH N T|wasn't W AH Z AH N T|aren't AA R N T|won't W OW N T|can't K AE N T|couldn't K UH D AH N T|have HH AE V|has HH AE Z|had HH AE D|this DH IH S|that DH AE T|that's DH AE T S|these DH IY Z|those DH OW Z|there DH EH R|there's DH EH R Z|their DH EH R|they DH EY|they're DH EH R|them DH EH M|then DH EH N|than DH AE N|though DH OW|through TH R UW|thought TH AO T|what W AH T|what's W AH T S|when W EH N|where W EH R|why W AY|who HH UW|how HH AW|here HH IY R|here's HH IY R Z|one W AH N|once W AH N S|ones W AH N Z|some S AH M|something S AH M TH IH NG|come K AH M|comes K AH M Z|coming K AH M IH NG|gone G AO N|give G IH V|given G IH V AH N|live L IH V|move M UW V|moved M UW V D|moves M UW V Z|moving M UW V IH NG|movie M UW V IY|love L AH V|above AH B AH V|every EH V R IY|everything EH V R IY TH IH NG|everyone EH V R IY W AH N|very V EH R IY|many M EH N IY|any EH N IY|again AH G EH N|against AH G EH N S T|said S EH D|says S EH Z|say S EY|people P IY P AH L|because B IH K AH Z|could K UH D|would W UH D|should SH UH D|put P UH T|push P UH SH|pull P UH L|full F UH L|good G UH D|look L UH K|great G R EY T|break B R EY K|okay OW K EY|ok OW K EY|hey HH EY|hi HH AY|hello HH AH L OW|yeah Y AE|no N OW|know N OW|knows N OW Z|known N OW N|now N AW|not N AA T|nothing N AH TH IH NG|other AH DH ER|another AH N AH DH ER|both B OW TH|only OW N L IY|own OW N|over OW V ER|open OW P AH N|even IY V IH N|ever EH V ER|never N EH V ER|seven S EH V AH N|eleven IH L EH V AH N|four F AO R|eight EY T|zero Z IH R OW|hundred HH AH N D R AH D|thousand TH AW Z AH N D|million M IH L Y AH N|billion B IH L Y AH N|model M AA D AH L|models M AA D AH L Z|video V IH D IY OW|videos V IH D IY OW Z|audio AO D IY OW|camera K AE M R AH|actually AE K CH AH L IY|really R IH L IY|real R IY L|pretty P R IH T IY|beautiful B Y UW T AH F AH L|face F EY S|faces F EY S IH Z|eye AY|eyes AY Z|eyebrow AY B R AW|eyebrows AY B R AW Z|mouth M AW TH|mouse M AW S|lips L IH P S|tongue T AH NG|teeth T IY TH|head HH EH D|voice V OY S|talk T AO K|talking T AO K IH NG|laugh L AE F|laughing L AE F IH NG|smile S M AY L|friend F R EH N D|friends F R EH N D Z|world W ER L D|word W ER D|words W ER D Z|work W ER K|works W ER K S|working W ER K IH NG|workflow W ER K F L OW|girl G ER L|woman W UH M AH N|women W IH M IH N|child CH AY L D|children CH IH L D R AH N|mother M AH DH ER|father F AA DH ER|brother B R AH DH ER|water W AO T ER|always AO L W EY Z|already AO L R EH D IY|also AO L S OW|all AO L|almost AO L M OW S T|enough IH N AH F|tough T AH F|rough R AH F|cough K AO F|minute M IH N AH T|minutes M IH N AH T S|second S EH K AH N D|seconds S EH K AH N D Z|hour AW ER|hours AW ER Z|today T AH D EY|tomorrow T AH M AA R OW|tonight T AH N AY T|together T AH G EH DH ER|computer K AH M P Y UW T ER|code K OW D|free F R IY|sure SH UH R|sugar SH UH G ER|heart HH AA R T|hold HH OW L D|cool K UW L|school S K UW L|blood B L AH D|door D AO R|idea AY D IY AH|area EH R IY AH|image IH M IH JH|images IH M IH JH IH Z|wait W EY T|want W AA N T|wants W AA N T S|watch W AA CH|change CH EY N JH|changed CH EY N JH D|strange S T R EY N JH|use Y UW Z|used Y UW Z D|uses Y UW Z IH Z|using Y UW Z IH NG|music M Y UW Z IH K|news N UW Z|new N UW|few F Y UW|view V Y UW|minimax M IH N IY M AE K S|google G UW G AH L|youtube Y UW T UW B|comfyui K AH M F IY Y UW AY|gonna G AH N AH|gotta G AA T AH|wanna W AA N AH|lead L IY D|read R IY D|ready R EH D IY|bread B R EH D|instead IH N S T EH D|dead D EH D|bear B EH R|wear W EH R|early ER L IY|learn L ER N|sign S AY N|design D IH Z AY N|island AY L AH N D|listen L IH S AH N|half HH AE F|calm K AA M|walk W AO K|answer AE N S ER|sword S AO R D|wrong R AO NG|write R AY T|whole HH OW L|knife N AY F|knee N IY|busy B IH Z IY|business B IH Z N AH S|quiet K W AY AH T|quite K W AY T|science S AY AH N S|machine M AH SH IY N|police P AH L IY S|special S P EH SH AH L|ocean OW SH AH N|sorry S AA R IY|please P L IY Z|thanks TH AE NG K S|thank TH AE NG K|goodbye G UH D B AY|bye B AY|wow W AW|oh OW|uh AH|um AH M|hmm HH M|ha HH AA|haha HH AA HH AA|ooh UW|aah AA|ai EY AY|lora L AO R AH|gpu JH IY P IY Y UW|name N EY M|namaste N AH M AH S T EY|hai HH EH|main M EY N|kya K Y AA|nahi N AH HH IY`.split("|").forEach(l => { const i = l.indexOf(" "); EXC[l.slice(0, i)] = l.slice(i + 1).split(" "); });
  const LET = { A: "EY", B: "B IY", C: "S IY", D: "D IY", E: "IY", F: "EH F", G: "JH IY", H: "EY CH", I: "AY", J: "JH EY", K: "K EY", L: "EH L", M: "EH M", N: "EH N", O: "OW", P: "P IY", Q: "K Y UW", R: "AA R", S: "EH S", T: "T IY", U: "Y UW", V: "V IY", W: "D AH B AH L Y UW", X: "EH K S", Y: "W AY", Z: "Z IY" };
  /* Hindi letters read almost as written: consonant + its vowel */
  const HC = { क: "K", ख: "K", ग: "G", घ: "G", ङ: "NG", च: "CH", छ: "CH", ज: "JH", झ: "JH", ञ: "N", ट: "T", ठ: "T", ड: "D", ढ: "D", ण: "N", त: "T", थ: "T", द: "D", ध: "D", न: "N", प: "P", फ: "F", ब: "B", भ: "B", म: "M", य: "Y", र: "R", ल: "L", व: "V", श: "SH", ष: "SH", स: "S", ह: "HH", ळ: "L" };
  const HV = { अ: "AH", आ: "AA", इ: "IH", ई: "IY", उ: "UH", ऊ: "UW", ए: "EY", ऐ: "EH", ओ: "OW", औ: "AO", ऋ: "R IH", ऑ: "AO" }, HM = { "ा": "AA", "ि": "IH", "ी": "IY", "ु": "UH", "ू": "UW", "े": "EY", "ै": "EH", "ो": "OW", "ौ": "AO", "ृ": "R IH", "ॉ": "AO" };
  function hindi(w) {
    const s = [...w.normalize("NFD").replace(/़/g, "")], o = []; s.forEach((c, i) => {
      if (HC[c]) { o.push(HC[c]); const n = s[i + 1]; if (n && !HM[n] && n !== "्" && !(HC[n] && s[i + 2] && HM[s[i + 2]] && i > 0)) o.push("AH"); else if (!n && s.length === 1) o.push("AH"); }
      else if (HV[c]) o.push(...HV[c].split(" ")); else if (HM[c]) o.push(...HM[c].split(" ")); else if (c === "ं" || c === "ँ") o.push("N");
    }); return o;
  }
  const ONE = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TEN = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
  function num(n) {
    if (n < 20) return [ONE[n]]; if (n < 100) return [TEN[n / 10 | 0], ...(n % 10 ? [ONE[n % 10]] : [])]; if (n < 1000) return [ONE[n / 100 | 0], "hundred", ...(n % 100 ? num(n % 100) : [])];
    if (n >= 1100 && n < 2100 && n % 1000 >= 10 && n < 1e4) return [...num(n / 100 | 0), ...(n % 100 ? num(n % 100) : ["hundred"])];
    for (const [k, w] of [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]]) if (n >= k) return [...num(Math.floor(n / k)), w, ...(n % k ? num(n % k) : [])]; return [];
  }
  function sounds(word) { // one written word -> sounds
    if (/[ऀ-ॿ]/.test(word)) return hindi(word);
    const w = word.toLowerCase().replace(/[‘’`]/g, "'").replace(/^'+|'+$/g, ""); if (EXC[w]) return EXC[w].slice();
    const parts = word.replace(/[‘’`]/g, "'").match(/\d+(?:[.,]\d+)*|[A-Za-zÀ-ɏ']+|[%&$+]/g) || [], o = [];
    for (const p of parts) {
      if (/^\d/.test(p)) { const [a, b] = p.replace(/,(?=\d{3})/g, "").split("."); const ws = a.length > 12 ? [...a].map(d => ONE[d]) : num(+a); if (b) ws.push("point", ...[...b].map(d => ONE[d])); for (const x of ws) o.push(...sounds(x)); continue; }
      const sym = { "%": "percent", "&": "and", "$": "dollar", "+": "plus" }[p]; if (sym) { o.push(...sounds(sym)); continue; }
      const l = p.toLowerCase(); if (EXC[l]) { o.push(...EXC[l]); continue; }
      const u = p.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
      if ((p === u && u.length > 1 && u.length < 6 && !/'/.test(u) && !/[AEIOU]/.test(u.slice(1, -1))) || (u.length === 1 && u !== "A" && u !== "I") || !/[AEIOUY]/.test(u)) { for (const c of u) if (LET[c]) o.push(...LET[c].split(" ")); continue; }
      const m = /^(.{3,})('S|S|'LL|'D|ING|ED)$/.exec(u), base = m && EXC[m[1].toLowerCase()];
      if (base) { o.push(...base); const last = base[base.length - 1]; o.push(...({ ING: ["IH", "NG"], "'LL": ["AH", "L"], "'D": ["D"], ED: /^[TD]$/.test(last) ? ["IH", "D"] : [/^(P|K|S|F|SH|CH|TH)$/.test(last) ? "T" : "D"] }[m[2]] || (/^(S|Z|SH|CH|JH)$/.test(last) ? ["IH", "Z"] : [/^(P|T|K|F|TH)$/.test(last) ? "S" : "Z"]))); continue; }
      for (let i = 0; i < u.length;) {
        const rs = BY[u[i]]; let hit = null; if (rs) for (const r of rs) if (u.startsWith(r[1], i) && side(r[0], u, i - 1, -1) && side(r[2], u, i + r[1].length, 1)) { hit = r; break; }
        if (hit) { o.push(...hit[3]); i += hit[1].length; } else i++;
      }
    }
    return o;
  }
  function read(text) { // text -> [{ w, ph, pause }]; pause = how long the speaker stops after the word
    const out = []; for (const t of text.replace(/\[[^\]]*\]/g, " ").replace(/[—–]/g, ", ").replace(/([.,!?;:…])(?=[A-Za-z])/g, "$1 ").split(/\s+/)) {
      for (const h of t.split(/-(?=\S)/)) { const ph = sounds(h).filter(p => PI[p]); if (ph.length) out.push({ w: h.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}%']+$/gu, ""), ph, pause: 0 }); }
      if (out.length) { const e = /([.!?…।]|[,;:])["')\]]*$/.exec(t); if (e) out[out.length - 1].pause = /[,;:]/.test(e[1]) ? .16 : .36; }
    }
    return out;
  }

  /* ---- no recording: natural lengths for typed words ---- */
  const VOW = new Set("AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW".split(" ")), LEN = { AW: .17, AY: .16, OY: .18, OW: .15, EY: .14, AA: .13, AE: .13, AO: .13, ER: .12, IY: .11, UW: .11, EH: .1, IH: .075, UH: .08, AH: .075, S: .1, SH: .11, CH: .11, F: .095, Z: .08, M: .075, W: .07, HH: .055, T: .06, D: .055, DH: .045, B: .07, P: .08 };
  function speak(words, rate = 1) {
    let t = .12; return words.map((w, i) => {
      const last = w.pause > .2, sounds = w.ph.map((p, k) => { const d = (LEN[p] || .07) * (last && k >= w.ph.length - 2 ? 1.35 : 1) * (w.ph.length > 6 ? .9 : 1) / rate, s = [p, t, t + d]; t += d; return s; });
      t += (w.pause + (i % 5 === 4 && !w.pause ? .03 : 0)) / rate; return { w: w.w, s: sounds };
    });
  }

  /* ---- recording -> 13 numbers per 10 ms (plus how fast they change) ---- */
  const SR = 16000, HOP = 160, WIN = 400, NF = 512, NM = 26, NC = 13, DIM = 26;
  const cosT = new Float32Array(NF / 2), sinT = new Float32Array(NF / 2), rev = new Uint16Array(NF), ham = new Float32Array(WIN); for (let i = 0; i < NF / 2; i++) { cosT[i] = Math.cos(2 * Math.PI * i / NF); sinT[i] = -Math.sin(2 * Math.PI * i / NF); } for (let i = 0; i < NF; i++) { let r = 0; for (let b = 0; b < 9; b++) r |= (i >> b & 1) << (8 - b); rev[i] = r; } for (let i = 0; i < WIN; i++) ham[i] = .54 - .46 * Math.cos(2 * Math.PI * i / (WIN - 1));
  const mel = f => 1127 * Math.log(1 + f / 700), imel = m => 700 * (Math.exp(m / 1127) - 1), DCT = new Float32Array(NC * NM); for (let c = 0; c < NC; c++) for (let m = 0; m < NM; m++) DCT[c * NM + m] = Math.cos(Math.PI * c * (m + .5) / NM) * Math.sqrt(2 / NM) * (c ? 1 + 11 * Math.sin(Math.PI * c / 22) : 1) / (c ? 6 : 4);
  function bank(warp) { const lo = mel(80), hi = mel(7200), p = []; for (let i = 0; i < NM + 2; i++) { const f = imel(lo + (hi - lo) * i / (NM + 1)); p.push(Math.min(7900, f * warp) / SR * NF); } return p; }
  function power(x) { // power spectrum per step, shared by all the voice sizes we try
    const T = Math.max(1, Math.floor((x.length - WIN) / HOP) + 1), P = new Float32Array(T * 257), re = new Float32Array(NF), im = new Float32Array(NF), E = new Float32Array(T);
    for (let t = 0; t < T; t++) {
      re.fill(0); im.fill(0); let e = 1e-9; for (let i = 0; i < WIN; i++) { const k = t * HOP + i, v = (x[k] || 0) - .97 * (x[k - 1] || 0); re[rev[i]] = v * ham[i]; e += (x[k] || 0) ** 2; } E[t] = 10 * Math.log10(e / WIN);
      for (let s = 2; s <= NF; s <<= 1) { const h = s >> 1, st = NF / s; for (let i = 0; i < NF; i += s) for (let j = 0; j < h; j++) { const a = i + j, b = a + h, c = cosT[j * st], d = sinT[j * st], r = re[b] * c - im[b] * d, q = re[b] * d + im[b] * c; re[b] = re[a] - r; im[b] = im[a] - q; re[a] += r; im[a] += q; } }
      for (let k = 0; k < 257; k++) P[t * 257 + k] = re[k] * re[k] + im[k] * im[k];
    }
    return { T, P, E };
  }
  function feats(pw, warp = 1) {
    const { T, P, E } = pw, b = bank(warp), C = new Float32Array(T * NC), lm = new Float32Array(NM), F = new Float32Array(T * DIM);
    const s = [...E].sort((a, c) => a - c), top = s[Math.floor(T * .95)], low = s[Math.floor(T * .05)], gate = Math.max(top - 32, Math.min(low + 9, top - 12)), floor = Math.pow(10, (top - 62) / 10) * 60;
    for (let t = 0; t < T; t++) {
      for (let m = 0; m < NM; m++) { const a = b[m], c = b[m + 1], d = b[m + 2]; let v = floor, k = Math.ceil(a); for (; k < c; k++) v += P[t * 257 + k] * (k - a) / (c - a); for (; k < d; k++) v += P[t * 257 + k] * (d - k) / (d - c); lm[m] = Math.log(v); }
      for (let c = 0; c < NC; c++) { let v = 0; for (let m = 0; m < NM; m++) v += DCT[c * NM + m] * lm[m]; C[t * NC + c] = v; }
    }
    const mu = new Float64Array(NC); let n = 0; for (let t = 0; t < T; t++) if (E[t] > gate) { n++; for (let c = 0; c < NC; c++) mu[c] += C[t * NC + c]; } for (let c = 0; c < NC; c++) mu[c] /= n || 1;
    for (let t = 0; t < T; t++) for (let c = 0; c < NC; c++) { const g = u => C[Math.min(T - 1, Math.max(0, u)) * NC + c]; F[t * DIM + c] = g(t) - mu[c]; F[t * DIM + NC + c] = (2 * (g(t + 2) - g(t - 2)) + g(t + 1) - g(t - 1)) * .25; }
    return { T, F, E, gate, top };
  }

  /* ---- sound model: 3 steps per sound, a few bell curves each ---- */
  let M = null; // { mix, mean, ivar, k, big }  index: sound*3+step
  function setModel(m) { M = m; }
  function unpackModel(d) { const bin = atob(d.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const f = new Float32Array(new Int16Array(u.buffer)); for (let i = 0; i < f.length; i++) f[i] *= d.scale; const S = PH.length * 3, a = S * d.mix * DIM, mean = f.slice(0, a), iv = f.slice(a, 2 * a), k = f.slice(2 * a, 2 * a + S * d.mix), big = f.slice(2 * a + S * d.mix); return { mix: d.mix, mean, ivar: iv.map(Math.exp), k, big }; }
  function logp(F, t, s) { const { mix, mean, ivar, k } = M; let best = -1e9; for (let g = 0; g < mix; g++) { const o = (s * mix + g); let v = k[o]; if (v < -50) continue; for (let d = 0, a = o * DIM, b = t * DIM; d < DIM; d++) { const e = F[b + d] - mean[a + d]; v -= .5 * e * e * ivar[a + d]; } if (v > best) best = v; } return best; }
  /* the recogniser: a small neural net that looks at about 0.2 s around each moment and scores every sound */
  const OFFS = [-9, -6, -4, -2, -1, 0, 1, 2, 4, 6, 9];
  function unpackNet(d) { const bin = atob(d.data), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const q = new Int8Array(u.buffer); let o = 0; const layers = d.layers.map(l => { const w = new Float32Array(l.i * l.o); for (let r = 0; r < l.o; r++) for (let c = 0; c < l.i; c++) w[r * l.i + c] = q[o++] * l.s[r]; return { i: l.i, o: l.o, w, b: Float32Array.from(l.b) }; }); return { net: layers, mu: d.mu, sd: d.sd, prior: d.prior, big: Float32Array.from(d.big), tune: d.tune }; }
  function emit(ft) { // T x sounds: how likely each sound is at each step
    if (ft.L) return ft.L; const { T, F } = ft, n = PH.length, L = ft.L = new Float32Array(T * n);
    if (!M.net) { for (let t = 0; t < T; t++) for (let p = 0; p < n; p++) L[t * n + p] = Math.max(-90, logp(F, t, p * 3 + 1)); return L; }
    const { net, mu, sd, prior, tune } = M, X = new Float32Array(T * DIM); for (let t = 0; t < T; t++) for (let d = 0; d < DIM; d++) X[t * DIM + d] = (F[t * DIM + d] - mu[d]) / sd[d];
    let a = new Float32Array(net[0].i);
    for (let t = 0; t < T; t++) {
      a = new Float32Array(net[0].i); OFFS.forEach((o, k) => { const s = Math.min(T - 1, Math.max(0, t + o)) * DIM; a.set(X.subarray(s, s + DIM), k * DIM); });
      for (let l = 0; l < net.length; l++) { const { i, o, w, b } = net[l], y = new Float32Array(o); for (let r = 0, k = 0; r < o; r++) { let v = b[r]; for (let c = 0; c < i; c++) v += w[k++] * a[c]; y[r] = l < net.length - 1 && v < 0 ? 0 : v; } a = y; }
      let mx = -1e9; for (const v of a) if (v > mx) mx = v; let z = 0; for (const v of a) z += Math.exp(v - mx); z = mx + Math.log(z); for (let p = 0; p < n; p++) L[t * n + p] = tune.ac * Math.max(-14, a[p] - z - tune.pr * prior[p]);
    }
    return L;
  }
  /* fit the known sounds onto the recording: the best path through sound steps, with an optional pause between words */
  function fit(ft, words) {
    const seq = [[0, -1]]; words.forEach((w, i) => { w.ph.forEach(p => seq.push([PI[p], i])); seq.push([0, -1]); });
    const N = seq.length * 3, { T, F } = ft; if (T < seq.length) return null;
    const n = PH.length, L = M.net ? emit(ft) : null, cache = new Map(), need = new Set(seq.map(q => q[0])); for (const p of need) for (let k = 0; k < 3; k++) { const a = new Float32Array(T); for (let t = 0; t < T; t++) a[t] = L ? L[t * n + p] : Math.max(-90, logp(F, t, p * 3 + k)); cache.set(p * 3 + k, a); }
    const em = seq.flatMap(q => [0, 1, 2].map(k => cache.get(q[0] * 3 + k))), back = new Uint8Array(T * N); let a = new Float64Array(N).fill(-1e15), b = new Float64Array(N); a[0] = em[0][0]; a[3] = em[3][0] - 1;
    for (let t = 1; t < T; t++) {
      for (let s = 0; s < N; s++) {
        const q = s % 3, i = s / 3 | 0, quiet = seq[i][0] === 0; let v = a[s] + (quiet ? -.02 : -.25), k = 0; if (s && a[s - 1] - .9 > v) { v = a[s - 1] - .9; k = 1; }
        if (!q && i > 1 && seq[i - 1][0] === 0 && a[s - 4] - .7 > v) { v = a[s - 4] - .7; k = 2; }
        if (quiet && q === 2 && s > 1 && a[s - 2] - 1 > v) { v = a[s - 2] - 1; k = 3; }
        b[s] = v + em[s][t]; back[t * N + s] = k;
      } [a, b] = [b, a];
    }
    let s = N - 1; for (const e of [N - 1, N - 2, N - 3, N - 4]) if (a[e] > a[s]) s = e; const score = a[s] / T, path = new Int32Array(T); for (let t = T - 1; t >= 0; t--) { path[t] = s; const k = back[t * N + s]; s -= [0, 1, 4, 2][k]; if (s < 0) s = 0; }
    return { path, seq, score };
  }
  const spans = (r, words) => { const at = new Map(); r.path.forEach((s, t) => { const i = s / 3 | 0, e = at.get(i); if (e) e[1] = t + 1; else at.set(i, [t, t + 1]); }); const o = words.map(w => ({ w: w.w, s: [] })); let last = 0; r.seq.forEach(([p, wi], i) => { if (wi < 0) return; const e = at.get(i) || [last, last]; last = e[1]; o[wi].s.push([PH[p], e[0] * HOP / SR + .0075, e[1] * HOP / SR + .0075]); }); return o; };
  function snap(ws, v) { // after a pause, start the word where the voice is first heard
    ws.forEach((w, i) => { const s = w.s[0], p = i ? ws[i - 1].s[ws[i - 1].s.length - 1][2] : 0; if (s[1] - p < .08) return; let k = Math.round(s[1] * 100); const lo = Math.max(Math.round(p * 100) + 3, k - 14); while (k > lo && v[k - 1] > .22) k--; s[1] = Math.min(s[1], k / 100); }); return ws;
  }
  const WARPS = [1, 1.12, .9, 1.22, 1.06];
  /* one pass over a recording: pick the voice size (deep, high) on its first seconds, then score every moment. Reused for all later work */
  function hear(x) {
    if (x.F) { emit(x); return x; } const warps = M.net ? M.tune.warps : WARPS; let warp = 1; { const h = power(x.length > 14 * SR ? x.subarray(0, 14 * SR) : x); let b = -1e9; for (const w of warps) { const s = loop(feats(h, w)).score; if (s > b) { b = s; warp = w; } } }
    const f = feats(power(x), warp); f.warp = warp; f.L = emit(f); f.vol = loud(x); return f;
  }
  function match(x, words) { const f = hear(x), r = fit(f, words); return r && { words: snap(spans(r, words), f.vol), score: r.score, warp: f.warp }; }
  function loop(ft) { // any sound may follow any other: the best chain through the whole recording
    const n = PH.length, N = n * 3, { T } = ft, L = emit(ft), big = M.net ? M.tune.big : 1.2, ins = M.net ? M.tune.ins : 3, back = new Int16Array(T * N); let a = new Float64Array(N).fill(-1e15), b = new Float64Array(N); a[0] = 0;
    for (let t = 0; t < T; t++) {
      for (let p = 0; p < n; p++) { let v = -1e15, k = 0; for (let q = 0; q < n; q++) { const u = a[q * 3 + 2] + M.big[q * n + p] * big - ins; if (u > v) { v = u; k = q; } }
        for (let q = 0; q < 3; q++) { const s = p * 3 + q; let u = a[s] - .25, o = s; if (q && a[s - 1] - .9 > u) { u = a[s - 1] - .9; o = s - 1; } if (!q && v > u) { u = v; o = k * 3 + 2; } b[s] = u + L[t * n + p]; back[t * N + s] = o; } }
      [a, b] = [b, a];
    }
    let s = 0; for (let i = 0; i < N; i++) if (a[i] > a[s]) s = i; const score = a[s] / T, path = new Int32Array(T); for (let t = T - 1; t >= 0; t--) { path[t] = s; s = back[t * N + s]; } return { score, path };
  }
  function listen(x) { // no words given: write down the sounds themselves, in any language
    const f = hear(x), best = loop(f), o = []; let cur = null; best.path.forEach((s, t) => { const p = s / 3 | 0, fresh = !cur || cur.p !== p || (s % 3 === 0 && cur.q === 2); if (fresh) o.push(cur = { p, t0: t, t1: t + 1, q: 0 }); cur.t1 = t + 1; cur.q = s % 3; });
    const words = []; let w = null; for (const e of o) { if (!e.p) { if (e.t1 - e.t0 > 6) w = null; continue; } if (!w || (w.s.length > 5 && VOW.has(PH[e.p]) === false && e.t0 * HOP / SR - w.s[0][1] > .45)) words.push(w = { w: "", s: [] }); w.s.push([PH[e.p], e.t0 * HOP / SR + .0075, e.t1 * HOP / SR + .0075]); }
    return { words, score: best.score, warp: f.warp };
  }
  function loud(x) { const n = Math.floor(x.length / HOP), o = new Float32Array(n); for (let i = 0; i < n; i++) { let e = 1e-9; for (let k = i * HOP; k < (i + 2) * HOP; k++) e += (x[k] || 0) ** 2; o[i] = 10 * Math.log10(e / HOP / 2); } const top = [...o].sort((a, b) => a - b)[Math.floor(n * .95)] || 0; return o.map(v => Math.min(1.25, Math.max(0, (v - top + 26) / 24))); } // 0..1 every 10 ms

  /* ---- sounds to mouth shapes ---- */
  const CH = ["jaw_open", "pucker", "funnel", "mouth_stretch", "lips_press", "upper_lip_up", "lower_lip_down", "tuck", "tongue_out", "tongue_up", "smile"], CX = Object.fromEntries(CH.map((c, i) => [c, i]));
  const SH = Object.fromEntries(Object.entries({
    PP: { lips_press: .75 }, FF: { tuck: 1, jaw_open: .06, upper_lip_up: .3 }, TH: { jaw_open: .2, tongue_out: .42, lower_lip_down: .15, upper_lip_up: .1 }, DD: { jaw_open: .16, lower_lip_down: .22, upper_lip_up: .1, mouth_stretch: .1, tongue_up: .5 }, KK: { jaw_open: .22, lower_lip_down: .1 },
    CH: { funnel: .6, pucker: .2, jaw_open: .1, upper_lip_up: .35, lower_lip_down: .4 }, SS: { jaw_open: .06, mouth_stretch: .35, upper_lip_up: .25, lower_lip_down: .42 }, RR: { jaw_open: .16, funnel: .35, pucker: .25 }, LL: { jaw_open: .24, tongue_up: .8, lower_lip_down: .15 },
    AA: { jaw_open: .74, lower_lip_down: .15 }, AE: { jaw_open: .56, mouth_stretch: .35, upper_lip_up: .2, lower_lip_down: .15 }, AH: { jaw_open: .4, lower_lip_down: .1 }, EH: { jaw_open: .38, mouth_stretch: .3, upper_lip_up: .12, lower_lip_down: .15 }, IH: { jaw_open: .24, mouth_stretch: .32, lower_lip_down: .2, upper_lip_up: .1 }, IY: { jaw_open: .13, mouth_stretch: .62, lower_lip_down: .32, upper_lip_up: .15, smile: .12 },
    AO: { jaw_open: .5, funnel: .55, pucker: .12 }, OW: { jaw_open: .3, funnel: .6, pucker: .4 }, UW: { jaw_open: .24, pucker: .6, funnel: .6 }, UH: { jaw_open: .26, pucker: .3, funnel: .4 }, HH: { jaw_open: .24 },
  }).map(([k, v]) => [k, CH.map(c => v[c] || 0)]));
  const VIS = { B: "PP", P: "PP", M: "PP", F: "FF", V: "FF", TH: "TH", DH: "TH", T: "DD", D: "DD", N: "DD", L: "LL", K: "KK", G: "KK", NG: "KK", HH: "HH", CH: "CH", JH: "CH", SH: "CH", ZH: "CH", S: "SS", Z: "SS", R: "RR", ER: "RR", W: "UW", Y: "IY", AA: "AA", AE: "AE", AH: "AH", EH: "EH", IH: "IH", IY: "IY", AO: "AO", UW: "UW", UH: "UH", AW: "AA OW", AY: "AA IH", OY: "AO IH", OW: "AO OW", EY: "EH IY" };
  const SOFT = new Set(["DD", "KK", "SS", "TH", "LL", "HH"]), HARD = new Set(["PP", "FF"]), HOLD = { PP: ["jaw_open", "pucker", "funnel", "upper_lip_up", "lower_lip_down", "lips_press", "tongue_out"], FF: ["jaw_open", "funnel", "pucker", "lips_press", "tuck", "lower_lip_down", "tongue_out"] };
  /* words with timed sounds -> one row of mouth amounts per video frame, plus how much the voice owns the mouth */
  function track(words, frames, fps, start = 0, vol = null) {
    const Q = 4, n = frames * Q, step = 1 / fps / Q, lead = .03, keys = []; // the mouth gets there a moment before the sound
    for (const w of words) for (const [p, a, b] of w.s) { const v = (VIS[p] || "HH").split(" "), d = (b - a) / v.length; v.forEach((k, i) => keys.push({ k, a: a + d * i + start - lead, b: a + d * (i + 1) + start - lead })); }
    const out = Array.from({ length: frames }, () => new Float32Array(CH.length)), own = new Float32Array(frames); if (!keys.length) return { out, own };
    const val = keys.map((k, i) => {
      const v = Float32Array.from(SH[k.k]), nx = keys[i + 1]; if (SOFT.has(k.k) && nx && nx.a - k.b < .05) { const f = SOFT.has(nx.k) && keys[i + 2] ? keys[i + 2] : nx; for (const c of ["pucker", "funnel"]) v[CX[c]] = Math.max(v[CX[c]], SH[f.k][CX[c]] * .6); if (SH[f.k][CX.pucker] > .3) v[CX.mouth_stretch] *= .4; }
      if (vol && !HARD.has(k.k)) { const i0 = Math.max(0, Math.round((k.a + lead - start) * 100)), i1 = Math.max(i0 + 1, Math.round((k.b + lead - start) * 100)); let s = 0; for (let t = i0; t < i1; t++) s += vol[t] || 0; v[CX.jaw_open] *= .6 + .5 * s / (i1 - i0); } return v;
    });
    const raw = CH.map(() => new Float32Array(n)), on = new Float32Array(n); let j = 0;
    for (let q = 0; q < n; q++) { const t = q * step; while (j < keys.length - 1 && t >= keys[j].b) j++; const k = keys[j], pre = j ? keys[j - 1] : null; if (t >= k.a && t < k.b) { on[q] = 1; for (let c = 0; c < CH.length; c++) raw[c][q] = val[j][c]; } else if (pre && k.a - pre.b < .1 && t < k.a) { on[q] = 1; for (let c = 0; c < CH.length; c++) raw[c][q] = val[j - 1][c]; } }
    const blur = (x, s) => { const r = Math.ceil(s * 3), w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-.5 * ((i - r) / s) ** 2)), o = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let k = -r; k <= r; k++) { const u = i + k; b += w[k + r]; if (u >= 0 && u < n) a += w[k + r] * x[u]; } o[i] = a / b; } return o; };
    const sm = raw.map((x, c) => blur(x, (["pucker", "funnel", "mouth_stretch", "smile"].includes(CH[c]) ? .042 : .026) / step)), ow = blur(on, .05 / step);
    for (let f = 0; f < frames; f++) { const q = f * Q; for (let c = 0; c < CH.length; c++) out[f][c] = sm[c][q]; own[f] = Math.min(1, ow[q] * 1.15); }
    keys.forEach((k, i) => { if (!HARD.has(k.k)) return; // lips that must really meet: they close early after a pause, stay closed into the next one, and never for less than three frames
      const gp = i ? k.a - keys[i - 1].b : 1, gn = keys[i + 1] ? keys[i + 1].a - k.b : 1, a = k.a - (gp > .04 ? Math.min(.1, gp - .02) : 0), b = k.b + (gn > .04 ? Math.min(.06, gn - .02) : 0);
      const mid = (a + b) / 2, f0 = Math.round(mid * fps), h = Math.max(.045, (b - a) / 2), r = Math.ceil((h + .12) * fps); for (let f = f0 - r; f <= f0 + r; f++) { if (f < 0 || f >= frames) continue; const u = f / fps - mid, d = Math.abs(u), w = f === f0 ? 1 : Math.max(0, 1 - Math.max(0, d - h * .7) / ((u < 0 ? gp : gn) > .04 ? .11 : .045)); if (w) for (const c of HOLD[k.k]) { const i = CX[c]; out[f][i] += (SH[k.k][i] - out[f][i]) * w; } if (w) own[f] = Math.max(own[f], w); }
    });
    return { out, own };
  }
  return { PH, PI, CH, CX, DIM, SR, HOP, VOW, sounds, read, speak, power, feats, fit, spans, match, listen, hear, loud, track, setModel, unpackModel, unpackNet, OFFS, WARPS, model: () => M };
})();
