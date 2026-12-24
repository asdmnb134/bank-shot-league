'use strict';
/* How people play: what each star likes to do with the ball, and the jump shot they do it with. No DOM.
   Every number runs from -1 (never) to 1 (all the time), and 0 is an ordinary player. Styles nudge choices only; ratings still decide what goes in. */
const Style = (() => {
  /* ---------- jump shots: the drawing, seconds to fill the meter, lift, and how much a hand in the face matters ---------- */
  const FORMS = {
    shoot: { n: 'Classic', dur: 0.56, up: 10.6, c: 1, t: 'Smooth and easy to time.' },
    quick: { n: 'Quick trigger', dur: 0.46, up: 9.4, c: 1.04, t: 'Gone before the defender gets there. The meter fills fast.' },
    high: { n: 'High release', dur: 0.62, up: 11.4, c: 0.88, t: 'Slow and very hard to bother.' },
    kick: { n: 'Leg kick', dur: 0.59, up: 11.2, c: 0.93, t: 'Leans back and kicks out for room.' },
    sideset: { n: 'Side push', dur: 0.5, up: 9.6, c: 1.05, t: 'A low push from the side, quick to let go.' },
    sling: { n: 'Slingshot', dur: 0.6, up: 11, c: 0.94, t: 'Pulled back behind the head first.' }
  };
  const FK = Object.keys(FORMS), K = ['three', 'deep', 'drive', 'mid', 'post', 'pass', 'iso'];

  /* name | three deep drive mid post pass iso, in tenths | favourite dribble move | favourite finish | jump shot | in a few words */
  const S = `Victor Wembanyama|3 3 2 3 6 0 2|step|dunk|high|Shoots over everyone and finishes above the rim
Luka Doncic|6 5 3 4 5 7 9|step|floater|shoot|Step-back threes and passes nobody sees coming
Giannis Antetokounmpo|-9 -9 10 -4 6 3 4|spin|euro|sling|Euro steps and attacks the rim every time
Nikola Jokic|-2 -3 0 3 10 10 1|spin|hook|sling|Runs everything from the post
Shai Gilgeous-Alexander|-4 -5 8 9 2 2 8|hesi|floater|kick|Snakes into the lane and pulls up from the elbow
Jayson Tatum|6 4 3 3 3 1 6|step|euro|high|Side-step threes and strong drives
Jamal Murray|3 2 2 7 0 3 5|step|scoop|kick|Pull-ups out of the pick and roll
Anthony Edwards|5 3 8 4 0 -2 8|cross|dunk|kick|Explodes to the rim, then steps back for three
Tyrese Maxey|5 3 8 1 -5 1 5|hesi|scoop|quick|Full speed, all the time
Kawhi Leonard|0 -2 2 10 5 -2 5|legs|dunk|high|Gets to the mid-range spot and rises up
Anthony Davis|-7 -9 4 3 8 -3 0|spin|hook|high|Rolls hard and scores inside
Cooper Flagg|0 0 5 3 3 3 2|spin|dunk|shoot|Does a bit of everything
Cade Cunningham|0 0 4 6 3 7 5|hesi|floater|high|Big guard who picks defenses apart
Stephen Curry|10 10 -2 -3 -9 3 6|step|scoop|quick|Pulls up from anywhere past half court
Kevin Durant|1 1 0 10 4 -2 6|hesi|dunk|high|Rises over the top from mid-range
Alperen Sengun|-7 -9 2 1 10 6 3|spin|hook|sling|Footwork and hooks in the post
Austin Reaves|3 1 4 3 -3 4 4|hesi|euro|kick|Crafty drives and pull-ups
Bam Adebayo|-3 -7 3 6 5 4 1|spin|hook|shoot|Elbow jumpers and hard rolls
Jalen Johnson|-3 -5 7 0 2 6 2|cross|dunk|shoot|Grabs the board and runs
Donovan Mitchell|6 5 6 1 -5 0 8|step|euro|quick|Explosive drives and deep pull-ups
Amen Thompson|-10 -10 10 -3 1 4 2|cross|dunk|shoot|Lives above the rim
Karl-Anthony Towns|5 3 4 0 6 0 1|spin|scoop|kick|A center who shoots like a guard
LeBron James|0 2 8 -1 4 9 4|legs|dunk|sling|Freight train on the break who finds the open man
Devin Booker|0 0 2 10 2 4 6|legs|floater|shoot|The classic mid-range pull-up
Deni Avdija|0 -2 9 -4 0 4 2|cross|euro|shoot|Drives through contact
Scottie Barnes|-4 -6 5 0 5 6 2|spin|hook|shoot|Point forward who bullies inside
Paolo Banchero|-2 -3 6 5 5 3 6|cross|scoop|sling|Strong drives and tough jumpers
Jaylen Brown|0 -1 7 6 2 -3 5|hesi|dunk|shoot|Attacks downhill and pulls up
Joel Embiid|-3 -4 1 7 10 0 5|hesi|hook|kick|Face-up jumpers and post power
James Harden|8 7 3 -6 -3 8 10|step|euro|shoot|Step-back threes after a lot of dribbles
Evan Mobley|-4 -7 3 0 6 2 0|spin|hook|high|Long finisher inside
Jimmy Butler III|-6 -8 7 5 5 3 3|hesi|scoop|shoot|Gets to the rim and to the line
Jalen Brunson|0 0 4 8 3 1 8|hesi|floater|shoot|Footwork, fakes and floaters
Franz Wagner|-3 -5 9 0 1 2 2|cross|euro|shoot|Long euro steps to the rim
Stephon Castle|-4 -6 8 0 0 4 3|cross|dunk|shoot|Attacks the paint
Jalen Duren|-10 -10 4 -8 6 0 0|spin|dunk|shoot|Catches lobs
Tyrese Haliburton|6 7 0 -3 -6 10 3|step|floater|sideset|Quick passes and long threes
Pascal Siakam|-1 -2 5 4 7 2 3|spin|hook|high|Spin moves down low
Zion Williamson|-10 -10 10 -6 6 1 4|spin|scoop|shoot|Bulldozes to the rim
Chet Holmgren|3 2 4 0 1 0 1|hesi|dunk|high|Blocks one end, shoots at the other
Derrick White|6 3 0 -2 -5 2 0|hesi|floater|quick|Catch and shoot
Julius Randle|0 0 5 4 7 2 5|spin|scoop|sling|Bully drives and fadeaways
Kyrie Irving|2 1 5 6 -2 1 10|cross|scoop|quick|The best handles in the game
LaMelo Ball|8 9 1 -3 -7 8 5|behind|floater|sideset|Deep threes and flashy passes
Desmond Bane|6 4 1 4 -3 0 1|hesi|floater|sideset|Quick threes off the catch
Damian Lillard|8 10 3 -4 -8 2 7|hesi|scoop|quick|Shoots from the logo
De'Aaron Fox|-1 -2 10 3 -6 2 4|hesi|scoop|quick|Nobody beats this speed
Rudy Gobert|-10 -10 1 -10 3 -3 -6|spin|dunk|shoot|Screens, rolls and lobs
Michael Porter Jr.|7 5 -4 1 1 -5 -4|hesi|dunk|high|Shoots over anyone off the catch
Ja Morant|-3 -3 10 -1 -6 4 7|cross|scoop|kick|Flies at the rim
Lauri Markkanen|6 4 1 0 2 -4 -2|hesi|dunk|high|Seven-footer who shoots on the move
Trae Young|6 10 4 -5 -9 10 7|hesi|floater|quick|Logo threes, floaters and lobs
Domantas Sabonis|-7 -9 3 -1 9 8 0|spin|hook|sling|Hand-offs and post hooks
Kristaps Porzingis|5 6 0 1 6 -3 -2|hesi|hook|high|Deep threes from a giant
DeMar DeRozan|-9 -9 4 10 5 2 6|legs|scoop|kick|Fakes and mid-range fades
Brandon Ingram|-1 -2 2 9 1 2 6|legs|floater|high|Long pull-ups from the middle
Paul George|5 4 0 5 0 1 5|step|euro|high|Smooth threes off the dribble
CJ McCollum|3 2 1 5 -3 2 4|cross|floater|shoot|Pull-ups and floaters
Tyler Herro|5 4 2 4 -4 2 5|step|floater|quick|Threes off the dribble
Zach LaVine|5 5 4 2 -4 -1 4|cross|dunk|kick|Big hops and a pretty jumper
Darius Garland|3 4 3 2 -7 5 6|cross|floater|quick|Shifty handles and quick threes
Klay Thompson|9 6 -6 1 -2 -4 -7|hesi|scoop|quick|Catch, shoot, repeat
Draymond Green|-3 -5 0 -6 0 9 -3|spin|scoop|sideset|Passes first
Buddy Hield|9 7 -5 -3 -6 -4 -4|hesi|scoop|quick|Never saw a three to turn down
Jaren Jackson Jr.|3 2 4 -3 4 -5 1|spin|hook|sideset|Pushes up threes and drives
Fred VanVleet|6 6 -1 -2 -8 5 2|hesi|floater|quick|Deep threes and few mistakes
Coby White|5 4 4 -1 -6 1 3|hesi|floater|quick|Quick pull-ups
Norman Powell|6 3 5 1 -3 -5 2|hesi|euro|quick|Catch and shoot, or straight to the rim
Jalen Williams|0 -1 6 5 3 3 5|legs|euro|shoot|Strong drives and mid-range stops
RJ Barrett|0 -2 7 -2 1 0 1|cross|euro|sling|Left-handed drives
Tyler Kolek|2 1 0 0 -6 6 1|hesi|floater|shoot|Pass-first guard
Brook Lopez|5 5 -5 -3 4 -5 -8|spin|hook|sling|Waits behind the arc
Al Horford|4 1 -4 0 2 3 -7|spin|hook|sling|Threes and smart passes
Jalen Green|4 3 6 2 -6 -2 7|step|dunk|kick|Bounce and step-backs
Keyonte George|4 4 2 1 -7 4 6|step|floater|quick|Pull-up threes
Payton Pritchard|7 7 1 0 -8 1 5|step|floater|quick|Buzzer beaters from deep
Scoot Henderson|0 1 6 2 -6 3 4|cross|scoop|shoot|Powers into the lane
Ausar Thompson|-10 -10 8 -6 0 1 0|cross|dunk|shoot|Cuts and flies
AJ Dybantsa|0 0 7 4 1 -1 6|hesi|dunk|kick|Attacks from the wing
Cameron Boozer|0 -2 1 0 7 5 0|spin|hook|shoot|Strong hands in the post
Darryn Peterson|3 2 5 5 -2 0 6|step|scoop|shoot|Smooth scorer at every level`;
  const STAR = {};
  for (const l of S.split('\n')) { const a = l.split('|'), o = { star: true, mv: a[2], fin: a[3], form: a[4], t: a[5] }; a[1].split(' ').forEach((v, i) => { o[K[i]] = v / 10; }); STAR[a[0]] = o; }

  const c1 = v => clamp(v, -1, 1), nameOf = p => p.fn + ' ' + p.ln;
  /* everybody else plays to their ratings */
  function plain(p) {
    const r = p.r, i = POS.indexOf(p.pos), o = {
      three: c1((r.tre - 70) / 40), deep: c1((r.tre - 84) / 22), drive: c1((r.fin * 0.5 + r.spd * 0.3 + r.han * 0.2 - r.tre * 0.4 - 42) / 36), mid: c1((r.mid - Math.max(r.tre, r.fin) + 4) / 34),
      post: c1((r.fin * 0.5 + (p.ht - 76) * 5 - r.spd * 0.2 - 42) / 40), pass: c1((r.pas - 78) / 30), iso: c1((r.han - 80) / 32)
    }, k = (p.id * 7 + p.n * 3) % 97;
    o.mv = i > 2 ? 'spin' : ['cross', 'hesi', 'legs', 'step', 'behind'][k % 5];
    o.fin = r.fin > 76 && (p.ht - 74) * 3.2 + r.fin * 0.7 + r.spd * 0.25 > 84 ? 'dunk' : i > 2 ? 'hook' : ['scoop', 'euro', 'floater'][k % 3];
    o.form = p.ht >= 83 ? (k % 3 ? 'high' : 'sling') : p.ht <= 75 ? (k % 3 ? 'quick' : 'shoot') : ['shoot', 'shoot', 'shoot', 'quick', 'kick', 'high', 'sideset'][k % 7];
    const top = [['three', 'Shooter'], ['drive', 'Slasher'], ['mid', 'Mid-range scorer'], ['post', 'Works in the post'], ['pass', 'Passer']].map(([q, t]) => [o[q], t]).sort((a, b) => b[0] - a[0])[0];
    o.t = r.def + r.blk * 0.3 + r.stl * 0.3 > 134 && top[0] < 0.35 ? 'Defender' : top[0] > 0.12 ? top[1] : 'All-rounder'; return o;
  }
  /* kept by player, and worked out again when training has changed them */
  const memo = new WeakMap();
  function of(p) { let k = p.form || ''; for (const x of RK) k += p.r[x]; const m = memo.get(p); if (m && m.k === k) return m.o; const o = p.me ? plain(p) : STAR[nameOf(p)] || plain(p); memo.set(p, { k, o }); return o; }
  const formKey = p => (FORMS[p.form] ? p.form : of(p).form);
  function form(p) { const k = formKey(p), f = FORMS[k], j = ((p.id * 13) % 7 - 3) * 0.004; return { k, n: f.n, t: f.t, dur: f.dur + (p.form ? 0 : j), up: f.up, c: f.c }; }
  return { FORMS, FK, STAR, of, form, formKey, K };
})();
