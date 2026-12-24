'use strict';
/* Career mode's story: short talks with the coach, real teammates and the press that follow from what just happened.
   What you say moves three things: how much the coach trusts you, how well the team gets on, and how much the fans love you. No drawing here.
   L.story = { tr, ch, fan, seen: { moment: [game, year] }, n: games played, at: game of the last talk, cur: the talk that is waiting, pro: a promise, log } */
const Story = (() => {
  const ok = v => typeof v === 'number' && isFinite(v), lim = (v, d) => clamp(ok(v) ? v : d, 0, 100);
  const s1 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, WORD = { pts: ['score', 'points'], ast: ['hand out', 'assists'], reb: ['grab', 'rebounds'], stl: ['get', 'steals'] };
  const get = L => L.story || (L.story = { tr: 50, ch: 50, fan: 30, seen: {}, n: 0, at: -9, cur: null, pro: null, log: [], hi: 0 });
  /* accept anything an old or edited save holds and make it safe */
  function fix(L) {
    if (L.mode !== 'career') { delete L.story; return; } const S = L.story && typeof L.story === 'object' ? L.story : {}, o = { tr: lim(S.tr, 50), ch: lim(S.ch, 50), fan: lim(S.fan, 30), seen: {}, n: Math.max(0, Math.round(+S.n) || 0), at: ok(S.at) ? S.at : -9, cur: null, pro: null, log: [], hi: +S.hi || 0, cap: S.cap ? 1 : 0, meet: S.meet ? 1 : 0 };
    for (const k in S.seen || {}) if (M[k] && Array.isArray(S.seen[k])) o.seen[k] = [+S.seen[k][0] || 0, +S.seen[k][1] || 0];
    if (S.cur && M[S.cur.k] && S.cur.x && typeof S.cur.x === 'object') { const x = {}; for (const k in S.cur.x) x[k] = +S.cur.x[k] || 0; o.cur = { k: S.cur.k, x, q: typeof S.cur.q === 'string' ? S.cur.q.slice(0, 240) : '', ph: String(S.cur.ph || 'any') }; if (S.cur.shown) o.cur.shown = 1; if (!who(L, o.cur)) o.cur = null; }
    if (S.pro && (WORD[S.pro.k] || S.pro.k === 'win' || S.pro.k === 'to')) o.pro = { k: S.pro.k, n: +S.pro.n || 1 };
    if (!L.story) { const p = L.players[L.me], gp = (p.st ? p.st.gp : 0) + (L.career || []).reduce((a, c) => a + (+c.gp || 0), 0); if (gp > 0) { o.n = gp + 7; o.hi = Math.round(Math.max(p.st && p.st.gp ? p.st.pts / p.st.gp : 0, ...(L.career || []).map(c => c.l ? c.l.pts : 0)) * 1.9) + 2; for (const k of ['start', 'donuts', 'debut']) o.seen[k] = [0, 1]; } }   // a career from before the talks existed
    o.log = (Array.isArray(S.log) ? S.log : []).slice(0, 12).map(e => ({ y: +e.y || 1, g: +e.g || 0, w: String(e.w || ''), t: String(e.t || '') })); L.story = o;
  }

  /* ---------- who is speaking ---------- */
  const me = L => L.players[L.me], T = L => L.teams[L.my], P = (L, id) => L.players[id], ln = (L, id) => (P(L, id) ? P(L, id).ln : 'them'), nick = (L, id) => (L.teams[id] ? L.teams[id].name : 'them');
  function who(L, c) { const m = M[c.k]; if (m.who === 'mate' && !(P(L, c.x.m) && T(L).roster.includes(c.x.m))) return null; return m.who === 'mate' ? { k: 'mate', p: P(L, c.x.m), n: `${P(L, c.x.m).fn} ${P(L, c.x.m).ln}` } : { k: m.who, n: { coach: 'Coach', press: 'Reporter', agent: 'Your agent' }[m.who] }; }

  /* ---------- the moments ----------
     who, where, p: 3 always happens, 2 likely, 1 when it has been quiet; every: once a career ('life'), a season ('year') or every so many games;
     if(c): does it fit; q(L, x): what they say; a: [answer, what comes back, what it changes] */
  const M = {
    /* first days */
    start: { who: 'coach', at: 'office', p: 3, every: 'life', if: c => c.when === 'open' && c.S.n === 0 && c.L.year === 1, q: (L) => `Welcome to ${T(L).city}. I don't care what they wrote about you before today. What am I getting from you every night?`,
      a: [['Defense first.', 'Good. That gets you on the floor in this league.', { tr: 8 }], ['Buckets.', 'We will see. The other team gets paid too.', { fan: 6, tr: -1 }], ['Whatever wins the game.', 'I hear that a lot. Show me and you will never sit.', { ch: 5, tr: 4 }]] },
    donuts: { who: 'mate', at: 'locker', p: 3, every: 'life', if: c => c.when === 'game' && c.S.n >= 2 && c.S.n <= 6 && c.L.year === 1, q: () => 'Your locker is next to mine. House rule: the new one brings the donuts.',
      a: [['What does everybody like?', 'Asking first? You are going to be fine here.', { ch: 8 }], ['Donuts when we win.', 'Ha! Then you had better play.', { ch: 4, fan: 2 }], ['I am not new for long.', 'Sure. Still, no donuts, no music.', { ch: -4, tr: 2 }]] },
    debut: { who: 'press', at: 'press', p: 3, every: 'life', if: c => c.when === 'game' && c.S.n === 1 && c.L.year === 1, q: (L, x) => `Your first NBA game: ${s1(x.pts, 'point')}${x.win ? ' and a win' : ''}. How did it feel?`,
      a: [['Fast. I will be better next time.', 'Honest answer. See you after the next one.', { tr: 5 }], ['Like I have been here for years.', 'That one is going on the front page.', { fan: 8, ch: -2 }], ['The others made it easy for me.', 'They said nice things about you too.', { ch: 7 }]] },
    /* how you played */
    high: { who: 'press', at: 'press', p: 2, every: 6, if: c => c.when === 'game' && c.high && c.S.n > 4, q: (L, x) => `${x.pts} points, the most of your career. What got into you tonight?`,
      a: [['The rim looked huge.', 'It must have. What a night.', { fan: 7 }], ['They kept finding me open.', 'Your team will like hearing that.', { ch: 7 }], ['Ask me again after the next one.', 'We will hold you to it.', { fan: 3, tr: 3 }]] },
    star: { who: 'press', at: 'press', p: 2, every: 9, if: c => c.when === 'game' && c.g > 100 && c.win, q: (L) => `Simple question. Are you the best player on the ${nick(L, L.my)} right now?`,
      a: [['I am one of five out there.', 'A good answer in any locker room.', { ch: 7 }], ['On nights like this, yes.', 'That will be a headline by midnight.', { fan: 9, ch: -5 }], ['Ask the coach.', 'We did. There was a smile.', { tr: 4, fan: 2 }]] },
    waste: { who: 'press', at: 'press', p: 2, every: 8, if: c => c.when === 'game' && c.g > 88 && !c.win, q: (L, x) => `${s1(x.pts, 'point')} from you and still a loss to the ${nick(L, x.o)}. What was missing?`,
      a: [['Stops. We did not get any.', 'The coach said the same thing.', { tr: 5 }], ['Something from me at the end. I will fix it.', 'Not many would say that.', { tr: 3, ch: 6 }], ['I did my part.', 'All right. That is what we will print.', { fan: 2, ch: -9 }]] },
    rough: { who: 'coach', at: 'office', p: 2, every: 7, if: c => c.when === 'game' && c.g < 40 && c.x.fga >= 5, q: (L, x) => `${x.fgm} for ${x.fga} tonight. Sit down. What did you see out there?`,
      a: [['Give me the film. I will go through it tonight.', 'It is already on your phone.', { tr: 6, tp: 1 }], ['The shots just did not fall.', 'Then take better ones.', { tr: 1 }], ['I need the ball more.', 'You had it plenty.', { tr: -6, fan: 2 }]] },
    pickup: { who: 'mate', at: 'locker', p: 1, every: 12, if: c => c.when === 'game' && c.g < 52, q: () => 'Shake it off. Everybody in this room has had that night.',
      a: [['Thanks. I needed that.', 'Any time. Tomorrow we go again.', { ch: 7 }], ['Rebound for me after practice?', 'Bring water. We are not leaving early.', { ch: 5, tp: 1 }], ['I am fine.', 'If you say so.', { ch: -3 }]] },
    loose: { who: 'coach', at: 'gym', p: 2, every: 10, if: c => c.when === 'game' && c.x.to >= Math.max(3, 4 * c.k), q: (L, x) => `${x.to} turnovers. Take care of the ball, or you can hold it on the bench next to me.`,
      a: [['Simple passes tomorrow. Two turnovers at most.', 'I am writing that down.', { tr: 4, pro: ['to', 2] }], ['Some of those were good ideas.', 'Good ideas do not count on the board.', { tr: -3, fan: 3 }], ['Run me through the drill again.', 'Now you are talking. From the top.', { tr: 5 }]] },
    dimes: { who: 'mate', at: 'locker', p: 2, every: 12, if: c => c.when === 'game' && c.x.ast >= Math.max(4, 7 * c.k), q: (L, x) => `${x.ast} assists? I did not have to do anything but catch and shoot.`,
      a: [['Keep moving and I will keep finding you.', 'Deal.', { ch: 8 }], ['Make them all next time.', 'Oh, so it is my fault now? Fair.', { ch: 4, fan: 2 }], ['Reading the floor is half of it.', 'Listen to you, coach.', { tr: 5, ch: 2 }]] },
    glass: { who: 'coach', at: 'gym', p: 1, every: 14, if: c => c.when === 'game' && c.x.reb >= Math.max(5, 9 * c.k), q: (L, x) => `${x.reb} rebounds. You know what that is? That is wanting it more.`,
      a: [['I can do that every night.', 'I would like to see that.', { tr: 6 }], ['Somebody has to do the dirty work.', 'I will show the room that tape.', { tr: 3, ch: 4 }], ['I just like the ball.', 'Whatever works.', { fan: 4, tr: 1 }]] },
    hands: { who: 'press', at: 'press', p: 1, every: 14, if: c => c.when === 'game' && c.x.stl + c.x.blk >= Math.max(3, 5 * c.k), q: (L, x) => `You were everywhere on defense. Do people talk about that enough?`,
      a: [['The ones who matter do.', 'The coach nodded at that.', { tr: 6 }], ['They will now.', 'Consider it talked about.', { fan: 6 }], ['We guard as five.', 'And it shows.', { ch: 6 }]] },
    /* how the game went */
    blowout: { who: 'mate', at: 'bus', p: 1, every: 9, if: c => c.when === 'game' && c.m >= 15, q: () => 'That was over early. So who picks the music on the way home?',
      a: [['You do. I owe you a few assists.', 'Finally, some taste on this bus.', { ch: 7 }], ['Me. No arguments.', 'One song. Then we vote.', { ch: 2, fan: 3 }], ['No music. Let us watch the film.', 'You cannot be serious. You are serious.', { tr: 6, ch: -3 }]] },
    buried: { who: 'coach', at: 'locker', p: 2, every: 9, if: c => c.when === 'game' && c.m <= -15, q: () => 'Nobody likes this room right now. Anybody got something to say?',
      a: [['We stopped running back. That starts with me.', 'There it is. Tomorrow, nine in the morning.', { tr: 6, ch: 3 }], ['We have to talk more out there.', 'Then start talking. All of you.', { ch: 7 }], ['(Say nothing)', 'Fine. I will do the talking at practice.', { tr: -2 }]] },
    onepos: { who: 'press', at: 'press', p: 2, every: 9, if: c => c.when === 'game' && c.m > 0 && c.m <= 3, q: (L, x) => `You beat the ${nick(L, x.o)} by ${x.mg}. Did you want the last shot?`,
      a: [['Every single time.', 'We could tell.', { fan: 7, tr: 1 }], ['I wanted the right shot.', 'The coach will frame that.', { tr: 6, ch: 2 }], ['Honestly? I was hoping somebody else would.', 'Ha! That is the first honest answer tonight.', { ch: 4, fan: 1 }]] },
    heart: { who: 'mate', at: 'locker', p: 2, every: 9, if: c => c.when === 'game' && c.m < 0 && c.m >= -3, q: (L, x) => `${s1(-x.mg, 'point')}. One stop and we are laughing right now.`,
      a: [['Next time I get that stop.', 'I will be right behind you.', { tr: 3, ch: 4 }], ['Gym tomorrow, before everybody else?', 'I will bring the coffee.', { ch: 6, tp: 1 }], ['Somebody missed a switch.', 'Somebody. Right.', { ch: -8 }]] },
    hot: { who: 'press', at: 'press', p: 2, every: 6, if: c => c.when === 'game' && c.st >= 4, q: (L, x) => `${x.st} wins in a row. Is this team for real?`,
      a: [['Come and see for yourself.', 'We will. Everybody will.', { fan: 8 }], ['One game at a time.', 'The oldest answer in sports. Still a good one.', { tr: 6 }], ['We are only getting started.', 'Your teammates cheered at that.', { ch: 5, fan: 3 }]] },
    cold: { who: 'coach', at: 'office', p: 2, every: 6, if: c => c.when === 'game' && c.st <= -4, q: (L, x) => `${-x.st} losses in a row. I am changing something. What would you change?`,
      a: [['Put me on their best scorer.', 'Careful. I might.', { tr: 7 }], ['Let the bench start one. They have earned it.', 'They will hear you said that.', { ch: 7, tr: 1 }], ['The plays.', 'The plays are fine when we run them.', { tr: -7, fan: 2 }]] },
    boo: { who: 'press', at: 'press', p: 2, every: 14, if: c => c.when === 'game' && c.st <= -3 && c.home, q: () => 'There were some boos tonight. What do you say to the fans?',
      a: [['Fair enough. Keep coming, we will fix it.', 'They will respect that.', { fan: 8 }], ['We heard them. So did the whole locker room.', 'Let us see the next one, then.', { fan: 3, tr: 3 }], ['They can cheer for somebody else.', 'You are sure you want that printed?', { fan: -12 }]] },
    /* the people around you */
    corner: { who: 'mate', at: 'gym', p: 1, every: 16, if: c => c.when === 'game' && c.S.n > 5, q: () => 'When you drive, look for me in the corner. I will be there every time.',
      a: [['I will find you.', 'My hands are ready.', { ch: 4, pro: ['ast', 0] }], ['Then be ready.', 'Always am.', { ch: 3 }], ['Only if you are open.', 'I am always open.', { ch: -1, tr: 2 }]] },
    dinner: { who: 'mate', at: 'gym', p: 1, every: 16, if: c => c.when === 'game' && c.S.n > 4, q: () => 'The gym is open late. Shooting contest, loser buys dinner?',
      a: [['You are on.', 'I hope you brought your wallet.', { ch: 6, tp: 1 }], ['Make it free throws.', 'You just want a cheap night out.', { ch: 4, tr: 3 }], ['I need the rest.', 'Next week, then.', { tr: 1 }]] },
    vet: { who: 'mate', vet: 1, at: 'locker', p: 1, every: 'year', if: c => c.when === 'game' && c.vet && c.S.n > 6, q: (L, x) => 'I have played a lot of these seasons. Want a piece of advice?',
      a: [['Always.', 'Sleep. Eat. Then do the boring drills nobody films.', { ch: 5, tp: 2 }], ['How do you keep your legs fresh?', 'Ice, and knowing when not to jump.', { ch: 5, tp: 1 }], ['I am good, thanks.', 'That is what I said at your age.', { ch: -3 }]] },
    tired: { who: 'coach', at: 'gym', p: 1, every: 15, if: c => c.when === 'game' && c.S.n > 7, q: () => 'Your legs look heavy. Do you want tomorrow off?',
      a: [['No. I will be the first one here.', 'I will leave the lights on.', { tr: 5, tp: 1 }], ['Half a day would help.', 'Smart. Come in at noon.', { tr: 3 }], ['Yes. I have nothing left.', 'Thank you for telling me the truth.', { tr: 2, ch: 2 }]] },
    match: { who: 'coach', at: 'gym', p: 1, every: 11, if: c => c.when === 'game' && c.x.foe > 0 && c.S.n > 3, q: (L, x) => `The ${nick(L, x.nx)} are next, and ${P(L, x.foe) ? P(L, x.foe).fn + ' ' + P(L, x.foe).ln : 'their star'} is playing well. Who do I put there?`,
      a: [['Me.', 'I hoped you would say that.', { tr: 5, pro: ['win', 1] }], ['Send two and make the others beat us.', 'You have been listening in the meetings.', { tr: 4, ch: 2 }], ['I would rather save my legs for offense.', 'Everybody plays both ends here.', { tr: -6, fan: 1 }]] },
    draw: { who: 'coach', at: 'office', p: 1, every: 18, if: c => c.when === 'game' && c.S.n > 9, q: () => 'Two minutes left, tie game. Draw me a play.',
      a: [['A screen up top, and everybody else spreads out.', 'Simple. I like simple.', { tr: 4, ch: 5 }], ['Give me the ball and clear out.', 'Hm. Some nights that is the play.', { fan: 5, tr: 1 }], ['You are the coach. I will run what you call.', 'Good. Then run it hard.', { tr: 6 }]] },
    captain: { who: 'coach', at: 'office', p: 3, every: 'life', if: c => c.when === 'game' && c.S.tr >= 70 && c.S.ch >= 62 && c.S.n >= 14, q: () => 'I am naming a captain today. The room was asked, and your name came up the most.',
      a: [['I would be honored.', 'Then get out there and lead them.', { tr: 6, ch: 6, fan: 4, cap: 1 }], ['Only if we all share it.', 'That is exactly why they picked you.', { ch: 10, tr: 3, cap: 1 }], ['Give it to somebody older.', 'All right. That says a lot about you too.', { ch: 9 }]] },
    school: { who: 'coach', at: 'office', p: 1, every: 'year', if: c => c.when === 'game' && c.S.n > 8, q: (L) => `We are visiting a school in ${T(L).city} on the day off. Are you coming?`,
      a: [['Of course.', 'They made signs with your number.', { fan: 9, ch: 2 }], ['Can the whole team come?', 'Now that is an idea.', { fan: 6, ch: 6 }], ['I would rather rest.', 'I will tell them you said hello.', { fan: -5 }]] },
    shoes: { who: 'agent', at: 'tunnel', p: 2, every: 'life', if: c => c.when === 'game' && c.S.fan >= 58 && c.S.n > 12, q: () => 'Good news. A shoe company wants you in your own colors. How do you want them?',
      a: [['As loud as they come.', 'You will hear these from the top row.', { fan: 9, shoe: 1 }], ['Clean and simple.', 'Classic. They will sell for years.', { fan: 6, tr: 2, shoe: 2 }], ['Let us talk after the season.', 'Basketball first. I get it.', { tr: 5 }]] },
    /* the calendar */
    rival: { who: 'press', at: 'tunnel', p: 2, every: 12, if: c => c.when === 'game' && c.rv, q: (L, x) => `The ${nick(L, x.nx)} are next, and nobody in ${T(L).city} likes them. Any message?`,
      a: [['See you at tip-off.', 'That is going on a poster.', { fan: 7 }], ['It counts the same as any other game.', 'The fans will not agree with you.', { tr: 5, fan: -2 }], ['Nothing but respect. Then we play.', 'Well said.', { ch: 3, tr: 3 }]] },
    half: { who: 'coach', at: 'office', p: 3, every: 'year', if: c => c.when === 'game' && c.L.phase === 'regular' && c.L.day === Math.floor(c.L.sched.length / 2) + 1, q: (L, x) => `Half-way. We are ${x.w} and ${x.l}. Be honest with me. What are we?`,
      a: [['Better than people think.', 'Then let us show them.', { ch: 6, fan: 2 }], ['Not good enough yet.', 'No. But I like that you know it.', { tr: 6 }], ['My team.', 'It is their team too.', { fan: 6, ch: -5 }]] },
    voted: { who: 'press', at: 'press', p: 3, every: 'year', if: c => c.when === 'game' && c.L.phase === 'regular' && c.L.day === Math.floor(c.L.sched.length / 2) && EX.allStars(c.L).some(t => t.some(p => p.id === c.L.me)), q: () => 'You are an All-Star. Who do you thank first?',
      a: [['The fans. Every one of them.', 'They will love that.', { fan: 9 }], ['My teammates. I do not get here alone.', 'They were clapping in the back.', { ch: 9 }], ['The coach, for trusting me.', 'Somebody back there is smiling.', { tr: 7 }]] },
    playoffs: { who: 'press', at: 'press', p: 3, every: 'year', if: c => c.when === 'game' && c.L.phase === 'playoffs' && c.in && c.L.po.r === 0 && c.sg === 0, q: (L, x) => `The playoffs start, and you get the ${nick(L, x.nx)}. What changes now?`,
      a: [['It gets louder. I like loud.', 'So do we.', { fan: 6 }], ['Nothing. Same work, bigger room.', 'Spoken like you have done this before.', { tr: 6 }], ['We need everybody now.', 'The whole bench heard that.', { ch: 6 }]] },
    brink: { who: 'coach', at: 'locker', p: 3, every: 3, if: c => c.when === 'game' && c.brink, q: () => 'Lose the next one and we go home. What do you want to say to them?',
      a: [['Then we do not lose.', 'You heard it. Hands in.', { ch: 5, pro: ['win', 1] }], ['Everybody touches the ball.', 'That is how we got here.', { ch: 8 }], ['Run it through me.', 'All right. Then be ready.', { tr: 2, fan: 5 }]] },
    round: { who: 'mate', at: 'locker', p: 3, every: 3, if: c => c.when === 'game' && c.L.phase === 'playoffs' && c.in && c.L.po.r > 0 && c.sg === 0, q: (L, x) => `We are through! ${LG.rname(L, L.po.r)}. Did you think we would get this far?`,
      a: [['I knew it in October.', 'You did not. But I like it.', { ch: 5, fan: 3 }], ['We are not done.', 'No, we are not.', { tr: 5, ch: 3 }], ['Not without you.', 'Do not make me cry in here.', { ch: 9 }]] },
    out: { who: 'mate', at: 'locker', p: 3, every: 'year', if: c => c.when === 'game' && c.out, q: () => 'That one hurts. Remember how it feels.',
      a: [['I will. All summer.', 'Then it was worth something.', { tr: 5, tp: 2 }], ['We come back together.', 'I am holding you to that.', { ch: 9 }], ['I just want to go home.', 'Go. You earned the rest.', { ch: 1 }]] },
    champ: { who: 'press', at: 'press', p: 3, every: 'year', if: c => c.when === 'game' && c.L.phase === 'awards' && c.L.hist[0] && c.L.hist[0].won, q: (L) => `The ${nick(L, L.my)} are champions! Say something to ${T(L).city}!`,
      a: [['This one is for you!', 'Listen to that noise.', { fan: 16 }], ['Everybody in that room won this.', 'And they are all soaking wet.', { ch: 14 }], ['Let us do it again.', 'Already? You really are something.', { tr: 9, fan: 7 }]] },
    summer: { who: 'coach', at: 'gym', p: 3, every: 'year', if: c => c.when === 'summer', q: () => 'The season is over. What are you working on this summer?',
      a: [['My jump shot.', 'A thousand a day. I will count.', { tr: 3, up: ['tre', 'mid'] }], ['My defense.', 'My favorite answer.', { tr: 6, up: ['def', 'stl'] }], ['Getting stronger around the rim.', 'Then I will see you in the weight room.', { tr: 3, up: ['fin', 'reb'] }]] },
    year: { who: 'press', at: 'press', p: 3, every: 'year', if: c => c.when === 'open' && c.L.year > 1 && !c.S.meet, q: () => 'A new season. What is the goal this time?',
      a: [['A ring.', 'No pressure, then.', { fan: 7 }], ['To be better in April than in October.', 'We will check in April.', { tr: 6 }], ['To make the others better.', 'They will be glad to hear it.', { ch: 7 }]] },
    moved: { who: 'mate', at: 'locker', p: 3, every: 1, if: c => c.when === 'open' && c.S.meet, q: (L) => `Welcome to the ${nick(L, L.my)}. We have been waiting for somebody like you.`,
      a: [['Glad to be here. What do you need from me?', 'Exactly that.', { ch: 8 }], ['Let us win some games.', 'That is the idea.', { tr: 5, fan: 3 }], ['Which locker has the best light?', 'Mine. Do not even think about it.', { ch: 5 }]] },
    /* what you promised */
    kept: { who: 'coach', at: 'gym', p: 3, every: 1, if: c => c.when === 'game' && c.kept === 1, q: (L, x) => `You told me ${said(x)}. And you did it. I do not forget that.`,
      a: [['I meant it.', 'I know. Now I do.', { tr: 7 }], ['It was easy.', 'Then we will aim higher next time.', { fan: 3, tr: 3 }], ['The team made it happen.', 'You all did. Good night.', { ch: 5, tr: 4 }]] },
    broke: { who: 'coach', at: 'gym', p: 3, every: 1, if: c => c.when === 'game' && c.kept === -1, q: (L, x) => `You told me ${said(x)}. That is not what I saw tonight.`,
      a: [['No excuses. I will make it right.', 'All right. Tomorrow.', { tr: 1 }], ['I tried.', 'I know. Trying is where it starts.', { tr: -2 }], ['It was one night.', 'It was a promise.', { tr: -5 }]] }
  };
  const PK = ['pts', 'ast', 'reb', 'stl', 'win', 'to'];
  const said = x => { const k = PK[x.pk]; return k === 'win' ? 'we would win' : k === 'to' ? `you would keep it to ${s1(x.pn, 'turnover')}` : `you would ${WORD[k][0]} ${x.pn} ${x.pn === 1 ? WORD[k][1].slice(0, -1) : WORD[k][1]}`; };

  /* ---------- picking the next one ---------- */
  /* c: everything the conditions above look at */
  function ctx(L, when, g) {
    const S = get(L), t = T(L), R = LG.roster(L, t).filter(p => p.id !== L.me), n = LG.next(L), nx = n ? (n.h === L.my ? n.a : n.h) : -1, top = R.slice().sort((a, b) => ovr(b) - ovr(a)), k = (L.ql || 120) / 180;
    const foe = nx >= 0 ? LG.roster(L, L.teams[nx]).slice().sort((a, b) => ovr(b) - ovr(a))[0] : null, vet = R.filter(p => p.age >= 32).sort((a, b) => b.age - a.age)[0], x = { m: top.length ? top[Math.min(top.length - 1, Math.floor(Math.random() * Math.random() * 6))].id : 0, nx, foe: foe && ovr(foe) >= 86 ? foe.id : 0, w: t.w, l: t.l, st: t.st };
    const c = { L, S, when, x, k, vet, st: t.st, rv: n && L.phase === 'regular' ? EX.rival(L, n.h, n.a) : '', in: !!n };
    if (n && n.series) { const s = n.series, N = LG.need(L), mine = s.a === L.my ? s.wa : s.wb, his = s.a === L.my ? s.wb : s.wa; c.sg = s.wa + s.wb; c.brink = his === N - 1 && mine < N; } c.out = L.phase === 'playoffs' && !n && L.po.rounds[0].some(s => s.a === L.my || s.b === L.my) || (L.phase === 'awards' && !!g && !(L.hist[0] && L.hist[0].won));
    if (g) { const s = g.s; Object.assign(x, { pts: s.pts, reb: s.reb, ast: s.ast, stl: s.stl, blk: s.blk, to: s.to, fgm: s.fgm, fga: s.fga, o: g.o, win: g.win ? 1 : 0, mg: g.m }); Object.assign(c, { g: LG.grade(s).v, win: g.win, m: g.m, home: g.home, high: g.high, kept: g.kept || 0 }); if (g.pro) { x.pk = PK.indexOf(g.pro.k); x.pn = g.pro.n; } } return c;
  }
  const fresh = (S, k, m, L) => { const s = S.seen[k]; return !s || (m.every === 'life' ? false : m.every === 'year' ? s[1] !== L.year : S.n - s[0] >= m.every); };
  function choose(c) {
    const { L, S } = c, old = S.cur, gap = Math.max(3, Math.round((L.sched.length || 29) / 12)), quiet = S.n - S.at, fit = p => Object.keys(M).filter(k => M[k].p === p && fresh(S, k, M[k], L) && M[k].if(c));
    let l = fit(3); if (!l.length && old && S.n - (S.seen[old.k] || [0])[0] < 5) return null; if (!l.length && quiet >= gap && Math.random() < 0.65) l = fit(2); if (!l.length && quiet >= gap + 1 && Math.random() < 0.6) l = fit(1); if (!l.length) return null;
    const k = l.length > 1 && M[l[0]].p < 3 ? pick(l) : l[0], x = Object.assign({}, c.x); if (M[k].vet && c.vet) x.m = c.vet.id; if (M[k].who === 'mate' && !P(L, x.m)) return null; for (const q in x) if (!ok(x[q])) delete x[q]; S.seen[k] = [S.n, L.year]; S.at = S.n; if (k === 'moved') S.meet = 0; if (old && old.k !== k && !old.shown) delete S.seen[old.k]; return (S.cur = { k, x, q: M[k].q(L, x), ph: L.phase });   // the words are fixed now: by the time you answer, the season may have moved on
  }

  /* ---------- the league calls these ---------- */
  /* after every game of yours, played or simulated */
  function game(L, r, home, played) {
    const S = get(L), s = r.box[L.me]; if (!s || !(s.min > 0)) return null; const a = home ? r.hs : r.as, b = home ? r.as : r.hs, win = a > b, v = LG.grade(s).v; S.n++;
    const want = 62 - clamp(82 - ovr(me(L)), 0, 20) * 0.9;   // nobody expects a rookie to play like a star
    S.tr = clamp(S.tr + clamp((v - want) * 0.045, -1.2, 1.8) + (50 - S.tr) * 0.03, 0, 100); S.ch = clamp(S.ch + (win ? 0.6 : -0.5) + Math.min(1, s.ast * 0.12) + (50 - S.ch) * 0.025, 0, 100); S.fan = clamp(S.fan + clamp((v - 66) * 0.04, -1, 1.8) + (win ? 0.5 : -0.3) + (played ? 0.2 : 0) + (35 - S.fan) * 0.018, 0, 100);
    const high = s.pts > (S.hi || 0); if (high) S.hi = s.pts; let kept = 0, pro = S.pro; if (pro) { kept = (pro.k === 'win' ? win : pro.k === 'to' ? s.to <= pro.n : s[pro.k] >= pro.n) ? 1 : -1; S.pro = null; S.tr = clamp(S.tr + kept * 2, 0, 100); }
    S.last = { s: { pts: s.pts, reb: s.reb, ast: s.ast, stl: s.stl, blk: s.blk, to: s.to, fgm: s.fgm, fga: s.fga, tpm: s.tpm, ftm: s.ftm, pf: s.pf, min: s.min }, win, m: a - b, home, high, kept, pro, o: home ? r.a : r.h }; return S.last;
  }
  /* once the day is over and the next game is known: is there anything to talk about? */
  function day(L) { const S = get(L), g = S.last; if (!g) return null; delete S.last; return choose(ctx(L, 'game', g)); }
  const open = L => { get(L).cur = null; return choose(ctx(L, 'open')); }, summer = L => { get(L).cur = null; return choose(ctx(L, 'summer')); };

  /* everything the screen needs to show the talk that is waiting */
  function scene(L) { const S = get(L), c = S.cur; if (!c || !M[c.k]) return null; const w = who(L, c), m = M[c.k]; if (!w || !c.q || (c.ph !== L.phase && c.ph !== 'any' && S.n > (S.seen[c.k] || [0])[0])) { S.cur = null; return null; } return { k: c.k, who: w, at: m.at, q: c.q, a: m.a.map(a => a[0]) }; }
  const NAMES = { tr: 'Coach', ch: 'Team', fan: 'Fans' };
  function answer(L, i) {
    const S = get(L), c = S.cur; if (!c || !M[c.k] || !M[c.k].a[i]) return null; const m = M[c.k], [t, r, e] = m.a[i], w = who(L, c), p = me(L), out = [];
    for (const k of ['tr', 'ch', 'fan']) if (e[k]) { const o = S[k], v = Math.round(e[k] > 0 ? Math.max(1, e[k] * clamp((104 - o) / 50, 0.2, 1)) : e[k]); S[k] = clamp(o + v, 0, 100); out.push({ n: NAMES[k], v }); }   // the closer you already are, the less one good answer adds
    if (e.tp) { L.tp += e.tp; out.push({ n: e.tp === 1 ? 'Training point' : 'Training points', v: e.tp }); }
    if (e.up) for (const k of e.up) { p.r[k] = clamp(p.r[k] + 1, 20, 99); out.push({ n: RN[k], v: 1 }); }
    if (e.shoe) { p.look.sh = e.shoe === 1 ? 3 : 0; out.push({ n: 'New shoes', v: 0 }); }
    if (e.cap) { S.cap = 1; out.push({ n: 'Team captain', v: 0 }); LG.note(L, `${p.fn} ${p.ln} is named captain of the ${T(L).name}.`); }
    if (e.pro) { const k = e.pro[0], g = p.st && p.st.gp ? p.st : null, f = (L.ql || 120) / 120; S.pro = { k, n: e.pro[1] || Math.max(2, Math.round(Math.max(g ? (g[k] || 0) / g.gp * 1.2 : 0, 2.2 * f))) }; out.push({ n: S.pro.k === 'win' ? 'Promise: win the next game' : S.pro.k === 'to' ? `Promise: ${s1(S.pro.n, 'turnover')} at most` : `Promise: ${S.pro.n} ${WORD[k][1]} next game`, v: 0 }); }
    S.log.unshift({ y: L.year, g: S.n, w: w.n, t }); S.log.length = Math.min(S.log.length, 12); S.cur = null; return { t, r, out, who: w, at: m.at };
  }
  const promise = L => { const p = L.story && L.story.pro; return !p ? '' : p.k === 'win' ? 'Your promise: win this one' : p.k === 'to' ? `Your promise: ${s1(p.n, 'turnover')} at most` : `Your promise: ${p.n} ${WORD[p.k][1]}`; };
  /* what the three numbers do on the floor */
  const feel = L => { if (!L || L.mode !== 'career' || !L.story) return null; const S = L.story; return { tr: (S.tr - 50) / 50, ch: (S.ch - 50) / 50, fan: (S.fan - 30) / 70 }; };
  const words = (k, v) => ({ tr: ['Not sure about you', 'Still watching you', 'Counts on you', 'Builds the game around you'], ch: ['Hardly speak', 'Getting along', 'Good friends', 'Like family'], fan: ['Who?', 'Know your name', 'Wear your jersey', 'Chant your name'] })[k][v < 30 ? 0 : v < 55 ? 1 : v < 78 ? 2 : 3];
  return { M, get, fix, game, day, open, summer, scene, answer, promise, feel, words, who };
})();
