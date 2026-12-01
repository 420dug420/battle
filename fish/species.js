/* ============================================================
   SPECIES: every fish and pot critter. No DOM, no drawing; fish3d.js builds them.
   len: metres at Normal rank (ranks scale it: Tiny .35, Small .65, Normal 1, Large 1.8, Lunker 5).
   value: gold at Normal rank (ranks multiply it). biomes: where it lives; the first is its home colours.
   pal: [back, side, belly, fins, accent]. pattern: plain spots bars stripe stripes mottle bands tiger scales.
   rarity: common uncommon rare legend monster. Numbers are PLACEHOLDER tuning.
   ============================================================ */
const S = (id, name, arch, len, value, biomes, rarity, pal, pattern, p, x) => [id, Object.assign({ id, name, arch, len, value, biomes, rarity, pal, pattern, p: p || {}, monster: rarity === 'monster' }, x || {})];
const DEPTH = { shallows: [0, 15], kelp: [5, 40], open: [10, 120], abyss: [150, 2000], wreck: [20, 300] };

export const FISH = Object.fromEntries([
  /* Sunlit Shallows */
  S('sunperch', 'Sun perch', 'deep', .25, 4, ['shallows', 'kelp'], 'common', ['#4a6a2a', '#c8b040', '#f0e0a0', '#c87a2a', '#2a4a1a'], 'bars'),
  S('sergeant', 'Sergeant stripe', 'deep', .2, 3, ['shallows'], 'common', ['#2a3a4a', '#d8d8a0', '#f0f0e0', '#e8c840', '#1a1a1a'], 'bars'),
  S('mullet', 'Grey mullet', 'fusi', .45, 4, ['shallows', 'open'], 'common', ['#3a4a5a', '#a8b0b8', '#e8e8e8', '#6a7a8a', '#5a6a7a'], 'stripes', { h: 1.1, noAdipose: true }),
  S('bonefish', 'Bonefish', 'fusi', .6, 7, ['shallows'], 'uncommon', ['#5a7a8a', '#c8d8e0', '#f0f4f4', '#8aa0a8', '#a0b0b8'], 'stripes', { noAdipose: true, fork: .5 }),
  S('needlegar', 'Needlegar', 'cuda', .7, 6, ['shallows', 'open'], 'uncommon', ['#2a6a5a', '#7ac0a8', '#e0f0e8', '#3a8a7a', '#1a4a3a'], 'stripe', { snout: .15 }),
  S('puffer', 'Spotted puffer', 'puff', .3, 5, ['shallows', 'kelp'], 'uncommon', ['#6a5a2a', '#c8b070', '#f0e8d0', '#a08a4a', '#2a2010'], 'spots'),
  S('parrot', 'Parrot wrasse', 'deep', .45, 8, ['shallows'], 'uncommon', ['#2a8a6a', '#4ac0a0', '#e0d0f0', '#e05a8a', '#e05a8a'], 'scales', { h: .8, mouth: .7 }),
  S('moonfish', 'Moonfish', 'tall', .4, 9, ['shallows', 'open'], 'rare', ['#8a8a9a', '#d0d0d8', '#f0f0f0', '#e0c060', '#b0b0c0'], 'plain'),
  S('yellowtail', 'Yellowtail', 'tuna', .8, 10, ['shallows', 'open'], 'common', ['#3a5a8a', '#b0c0d0', '#f0f0f0', '#e8d040', '#e8d040'], 'stripe'),
  S('harlequinbass', 'Harlequin bass', 'deep', .3, 6, ['shallows'], 'uncommon', ['#1a1a2a', '#e8e0c0', '#f8f0e0', '#d04030', '#d04030'], 'bands', { h: .9 }),
  /* Kelp Forest */
  S('kelpbass', 'Kelp bass', 'deep', .55, 6, ['kelp'], 'common', ['#3a4a2a', '#7a8a5a', '#d8d8b0', '#4a5a3a', '#2a3a1a'], 'mottle'),
  S('calico', 'Calico rockfish', 'deep', .4, 7, ['kelp', 'wreck'], 'common', ['#6a3a2a', '#c87a5a', '#f0d8c0', '#a04a3a', '#4a2010'], 'mottle', { head: true }),
  S('lingcod', 'Lingcod', 'cuda', 1, 12, ['kelp'], 'uncommon', ['#4a4a2a', '#8a8a5a', '#d8d8c0', '#5a5a3a', '#2a2a14'], 'mottle', { snout: .02, h: 1.3 }),
  S('wolfeel', 'Wolf eel', 'eel', 1.6, 14, ['kelp'], 'uncommon', ['#4a4a4a', '#8a8a80', '#c8c8b8', '#5a5a5a', '#2a2a2a'], 'spots', { fangs: 6, h: 1.4, w: 1.2 }),
  S('greenling', 'Kelp greenling', 'fusi', .45, 4, ['kelp'], 'common', ['#4a5a2a', '#9aa060', '#e0d8a0', '#7a6a3a', '#c86a3a'], 'spots', { spiny: true, noAdipose: true }),
  S('cabezon', 'Cabezon', 'cat', .7, 9, ['kelp'], 'uncommon', ['#5a4a3a', '#8a7a5a', '#c8b890', '#6a5a3a', '#3a2a1a'], 'mottle', { barb: .3 }),
  S('sheephead', 'Sheephead', 'deep', .8, 10, ['kelp'], 'uncommon', ['#2a2a2a', '#c84a3a', '#f0e0d0', '#2a2a2a', '#1a1a1a'], 'bands', { h: .9, fangs: 4 }),
  S('seatrout', 'Sea trout', 'fusi', .62, 6, ['kelp', 'open'], 'common', ['#3d5a4a', '#a8a890', '#e8e4d8', '#4a5a4a', '#c87a7a'], 'spots'),
  S('blackbass', 'Black sea bass', 'deep', .55, 7, ['kelp', 'open'], 'common', ['#2e4a26', '#6a8a3a', '#e0dcb0', '#2e4a26', '#1e3a1a'], 'bars'),
  S('ribboneel', 'Ribbon eel', 'eel', .9, 11, ['kelp', 'shallows'], 'rare', ['#1a3a8a', '#2a5ac0', '#e8e040', '#e8e040', '#1a2a6a'], 'plain', { crest: 1.6, crestCol: '#e8e040', noPecs: true, h: .7 }),
  /* Open Sea */
  S('mackerel', 'Mackerel', 'fusi', .4, 3, ['open'], 'common', ['#1a4a5a', '#8ab0b8', '#f0f4f0', '#3a5a6a', '#0a2a3a'], 'tiger', { finlets: true, noAdipose: true, fork: .6 }),
  S('herring', 'Herring', 'fusi', .3, 2, ['open', 'kelp'], 'common', ['#2a4a6a', '#c0c8d0', '#f4f4f4', '#5a6a7a', '#3a5a7a'], 'plain', { h: 1.1, noAdipose: true }),
  S('bluefin', 'Bluefin tuna', 'tuna', 2.2, 40, ['open'], 'uncommon', ['#0a1a3a', '#7a8aa0', '#e8ecf0', '#2a3a5a', '#e8c040'], 'stripe'),
  S('skipjack', 'Skipjack', 'tuna', .8, 9, ['open'], 'common', ['#1a2a4a', '#a0b0c0', '#e8ecf0', '#3a4a6a', '#2a3a5a'], 'stripes'),
  S('marlin', 'Blue marlin', 'bill', 3.2, 60, ['open'], 'rare', ['#1a2a4a', '#6a8ab0', '#d8dce0', '#22304a', '#8ab0e0'], 'bars'),
  S('sailfish', 'Sailfish', 'bill', 2.6, 45, ['open', 'shallows'], 'rare', ['#1a2a5a', '#6a8ac0', '#e0e4e8', '#2a4a8a', '#9ac0f0'], 'spots', { sail: 2 }),
  S('swordfish', 'Swordfish', 'bill', 3, 50, ['open', 'abyss'], 'rare', ['#2a2a3a', '#6a6a7a', '#c8c8d0', '#3a3a4a', '#4a4a5a'], 'plain', { sail: .6 }),
  S('dorado', 'Dorado', 'deep', 1.2, 18, ['open', 'shallows'], 'uncommon', ['#2a7a5a', '#c8c040', '#f0e8a0', '#3a8ac0', '#3a8ac0'], 'spots', { h: .7, fork: .6 }),
  S('blueshark', 'Blue shark', 'shark', 2.5, 30, ['open'], 'uncommon', ['#1a3a7a', '#3a6ab0', '#f0f0f0', '#1a3a7a', '#2a4a8a'], 'plain', {}, { iris: '#101010' }),
  S('mako', 'Mako', 'shark', 3, 45, ['open'], 'rare', ['#2a3a5a', '#6a7a9a', '#f0f0f0', '#2a3a5a', '#4a5a7a'], 'plain', { eye: 1.6 }, { iris: '#101010' }),
  S('barracuda', 'Barracuda', 'cuda', 1.4, 16, ['open', 'shallows', 'wreck'], 'uncommon', ['#3a4a5a', '#a0a8b0', '#e8ecf0', '#4a5a6a', '#1a2a3a'], 'bars'),
  S('cod', 'Cod', 'fusi', .9, 8, ['open', 'kelp'], 'common', ['#5a5a3a', '#a0a070', '#e8e4d0', '#6a6a4a', '#3a3a20'], 'spots', { dorsals: 3, h: 1.2 }),
  /* The Deep */
  S('fangjaw', 'Fangjaw', 'fang', .8, 22, ['abyss'], 'uncommon', ['#0e1418', '#2a3a44', '#5a6a70', '#1a2228', '#1a2228'], 'stripes', {}, { glow: true, iris: '#9ab0b8' }),
  S('viperdragon', 'Viper dragon', 'fang', 1.1, 30, ['abyss'], 'rare', ['#0a0a10', '#1a1a2a', '#3a2a4a', '#2a1a3a', '#4a2a6a'], 'plain', { fangs: 1.5, lure: true, h: .7 }, { glow: true, iris: '#d040d0' }),
  S('hatchet', 'Hatchetfish', 'tall', .15, 6, ['abyss'], 'common', ['#4a5060', '#c0c8d0', '#e8f0f4', '#8a909a', '#a0a8b0'], 'plain', { h: 1.3, eye: 1.6, w: .6 }, { glow: true }),
  S('angler', 'Anglerfish', 'angler', .7, 28, ['abyss', 'wreck'], 'uncommon', ['#1a1410', '#3a3028', '#5a4a3a', '#2a2018', '#1a1410'], 'mottle', {}, { glow: true }),
  S('gulper', 'Gulper', 'angler', 1, 26, ['abyss'], 'rare', ['#0a0a0a', '#1a1a1a', '#2a2a2a', '#1a1a1a', '#0a0a0a'], 'plain', { mouth: 1.8, lure: .5, w: .6 }, { glow: true }),
  S('lanternfish', 'Lanternfish', 'fusi', .12, 3, ['abyss', 'open'], 'common', ['#1a2a3a', '#5a6a7a', '#9aa8b0', '#3a4a5a', '#3a4a5a'], 'plain', { eye: 1.6 }, { glow: true }),
  S('hagfish', 'Hagfish', 'lamprey', .6, 5, ['abyss', 'wreck'], 'common', ['#6a4a4a', '#a07a70', '#d0b0a0', '#8a6a60', '#5a3a3a'], 'plain'),
  S('ghostshark', 'Ghost shark', 'shark', 1.2, 20, ['abyss'], 'rare', ['#6a6a7a', '#a8a8b8', '#e0e0e8', '#8a8a9a', '#c0c0d0'], 'plain', { eye: 2.5, pec: 1.4 }, { iris: '#40e0a0' }),
  S('swallower', 'Black swallower', 'deep', .3, 15, ['abyss'], 'rare', ['#0a0a0a', '#1a1a1a', '#3a2a2a', '#1a1a1a', '#2a1a1a'], 'plain', { bigMouth: true, mouth: 1.6, fangs: 6, h: .6 }),
  S('frilled', 'Frilled eel', 'eel', 1.6, 24, ['abyss'], 'rare', ['#3a2a2a', '#6a4a40', '#9a7a6a', '#5a3a30', '#8a3a30'], 'plain', { fangs: 8, frills: true, crestCol: '#a03a3a' }),
  S('oarfish', 'Oarfish', 'eel', 6, 80, ['abyss', 'open'], 'legend', ['#a0a8b8', '#d0d8e0', '#f0f0f4', '#d03030', '#7a8090'], 'spots', { crest: 2, crestCol: '#d03030', crestAt: .02, h: 1.2 }),
  /* Drowned Wreck */
  S('rustgrouper', 'Rust grouper', 'deep', 1.6, 22, ['wreck'], 'uncommon', ['#5a3a20', '#8a5a30', '#c8a070', '#6a4020', '#3a2010'], 'mottle', { bigMouth: true, mouth: 1.3, head: true }, { plate: '#8a5a30' }),
  S('wreckmoray', 'Wreck moray', 'eel', 1.8, 18, ['wreck', 'kelp'], 'uncommon', ['#3a4a1a', '#6a7a2a', '#a0a050', '#4a5a20', '#1a2a0a'], 'mottle', { fangs: 8, h: 1.3 }),
  S('drownedcat', 'Drowned catfish', 'cat', 1.4, 16, ['wreck'], 'uncommon', ['#2a2a24', '#5a5a4a', '#a09a80', '#3a3a30', '#1a1a14'], 'spots', { barb: 1.6 }),
  S('palelamprey', 'Pale lamprey', 'lamprey', 1, 12, ['wreck', 'abyss'], 'uncommon', ['#b0a8a0', '#d0c8c0', '#e8e0d8', '#a09890', '#8a7a70'], 'plain'),
  S('widow', 'Widow puffer', 'puff', .35, 14, ['wreck'], 'rare', ['#1a1a1a', '#3a3a3a', '#6a6a6a', '#2a2a2a', '#c02020'], 'spots', { spikes: 1.6 }),
  S('gravefin', 'Gravefin shark', 'shark', 2.8, 40, ['wreck', 'abyss'], 'rare', ['#2a2a24', '#4a4a40', '#8a8a80', '#2a2a24', '#6a6a5a'], 'scales', { eye: .8 }, { iris: '#e0e040' }),
  S('hollowcod', 'Hollow cod', 'fusi', 1, 12, ['wreck'], 'uncommon', ['#8a8a80', '#b8b8b0', '#e0e0d8', '#7a7a70', '#2a2a28'], 'scales', { dorsals: 3, h: 1.2 }, { iris: '#e8e8d8' }),
  /* MONSTERS: rare event catches; they take a hooked fish as bait */
  S('ironmaw', 'Ironmaw', 'armored', 18, 400, ['abyss', 'wreck'], 'monster', ['#1e2638', '#3a4a66', '#8a8a90', '#1e2638', '#5a6a8a'], 'mottle', {}, { speed: .6 }),
  S('leviathan', 'Leviathan eel', 'eel', 46, 600, ['abyss'], 'monster', ['#1a1a2a', '#2a2a40', '#5a5a70', '#3a1a2a', '#6a1a2a'], 'scales', { fangs: 10, crest: 1.4, crestCol: '#6a1a2a', frills: true, h: 1.5 }, { glow: true, speed: .5, iris: '#e04040' }),
  S('lanternmother', 'Lanternmother', 'angler', 15, 500, ['abyss'], 'monster', ['#14100c', '#2a2018', '#4a3a2a', '#1a140e', '#2a2018'], 'mottle', { lure: 1.2 }, { glow: true, speed: .5 }),
  S('greathammer', 'Great hammer', 'shark', 13, 350, ['open', 'wreck'], 'monster', ['#3a4a5a', '#6a7a8a', '#e0e0e0', '#3a4a5a', '#4a5a6a'], 'plain', { hammer: true }, { speed: .7, iris: '#101010' }),
  /* sharks (not monsters) */
  S('blacktip', 'Blacktip reef shark', 'shark', 1.5, 22, ['shallows', 'open'], 'uncommon', ['#6a6a60', '#a8a89a', '#f0ece0', '#1a1a1a', '#1a1a1a'], 'plain', {}, { iris: '#101010' }),
  S('nurseshark', 'Nurse shark', 'shark', 2.4, 20, ['shallows', 'kelp'], 'common', ['#7a5a3a', '#9a7a52', '#d8c4a0', '#7a5a3a', '#5a4028'], 'plain', { blunt: 1.6, barbels: true, round: true, dorsalAt: .5, tailLen: 1.6, tailH: .6, eye: .6 }, { iris: '#c8a040' }),
  S('leopardshark', 'Leopard shark', 'shark', 1.4, 18, ['kelp', 'shallows'], 'common', ['#7a7a6a', '#a8a898', '#e8e4d8', '#7a7a6a', '#2a2a24'], 'bars', { dorsal: .8 }, { iris: '#101010' }),
  S('dogfish', 'Spiny dogfish', 'shark', .9, 8, ['kelp', 'open'], 'common', ['#4a5058', '#7a8088', '#d8dce0', '#4a5058', '#d8dce0'], 'spots', { dorsal: .7, eye: 1.3 }, { iris: '#40a0a0' }),
  S('hammerhead', 'Scalloped hammerhead', 'shark', 2.8, 38, ['open', 'shallows'], 'rare', ['#5a6a70', '#8a9aa0', '#eceee8', '#5a6a70', '#4a5a60'], 'plain', { hammer: true, dorsal: 1.4 }, { iris: '#101010' }),
  S('thresher', 'Thresher shark', 'shark', 3.2, 42, ['open'], 'rare', ['#4a3a5a', '#7a6a8a', '#ece8f0', '#4a3a5a', '#4a3a5a'], 'plain', { thresher: 3.2, eye: 1.5 }, { iris: '#101010' }),
  S('tigershark', 'Tiger shark', 'shark', 3.5, 48, ['open', 'shallows', 'wreck'], 'rare', ['#5a5a48', '#8a8a6a', '#e8e4d0', '#5a5a48', '#2a2a1a'], 'tiger', { blunt: 1.3, jaw: 1.3, teeth: 8 }, { iris: '#101010' }),
  S('sixgill', 'Sixgill shark', 'shark', 3.6, 44, ['abyss'], 'rare', ['#3a3a34', '#5a5a50', '#8a8a80', '#3a3a34', '#2a2a24'], 'plain', { dorsalAt: .56, dorsal: .6, eye: 1.6, gills: 6, blunt: 1.3 }, { iris: '#50e0a0' }),
  S('goblinshark', 'Goblin shark', 'shark', 3, 46, ['abyss'], 'rare', ['#c88a8a', '#d8a0a0', '#ecd0c8', '#b87a7a', '#a06060'], 'plain', { goblin: true, jaw: 1.2, teeth: 10, teethLen: 1.6, dorsal: .6, tailH: .7, eye: .7 }, { iris: '#101010' }),
  S('lanternshark', 'Lantern shark', 'shark', .4, 9, ['abyss'], 'common', ['#1a1a24', '#2a2a38', '#3a3a50', '#1a1a24', '#2a2a38'], 'plain', { eye: 1.8 }, { glow: true, iris: '#40e0e0' }),
  /* more MONSTERS */
  S('palebehemoth', 'Pale Behemoth', 'whale', 70, 900, ['open', 'abyss'], 'monster', ['#4a5a6a', '#7a8a9a', '#c8ccd0', '#4a5a6a', '#9aa4ae'], 'pleats', { barnacles: true }, { speed: .25, vswim: true, iris: '#e0e0a0' }),
  S('megalodon', 'Megalodon', 'shark', 36, 800, ['open', 'abyss'], 'monster', ['#3a4248', '#6a747a', '#e0e0d8', '#3a4248', '#4a545a'], 'scales', { blunt: 1.7, jaw: 1.8, mega: true, teeth: 14, teethLen: 1.6, eye: .7, dorsal: 1.1 }, { speed: .45, iris: '#101010' }),
  S('tuskjaw', 'Tuskjaw', 'lobefin', 16, 450, ['kelp', 'wreck'], 'monster', ['#3a3a20', '#6a6a3a', '#b0a878', '#4a4a28', '#2a2a14'], 'scales', {}, { speed: .5, iris: '#e8a020' }),
]);

export const CRITTERS = Object.fromEntries([
  S('rockcrab', 'Rock crab', 'crab', .2, 3, ['shallows', 'kelp', 'open'], 'common', ['#8a3a2a', '#a04a30', '#e0c0a0', '#a04a30', '#6a2a1a'], 'spots'),
  S('spidercrab', 'Spider crab', 'crab', .35, 6, ['kelp', 'abyss'], 'uncommon', ['#c86a3a', '#d88a5a', '#f0d0b0', '#c87a4a', '#8a4a2a'], 'spots', { spider: true }),
  S('skullhermit', 'Skullshell hermit', 'crab', .15, 8, ['wreck'], 'rare', ['#6a2a2a', '#8a3a3a', '#d0a090', '#8a3a3a', '#4a1a1a'], 'plain', { shell: true, claw: 1.3 }),
  S('eyecrab', 'Many-eyed crab', 'crab', .2, 10, ['wreck', 'abyss'], 'rare', ['#4a4a3a', '#6a6a50', '#a0a080', '#5a5a40', '#2a2a20'], 'mottle', { eyes: 7, eyeSize: 1.4 }, { eyeCol: '#e8e040' }),
  S('lobster', 'Lobster', 'lobster', .45, 12, ['kelp', 'shallows'], 'uncommon', ['#2a3a5a', '#3a4a6a', '#c0a080', '#2a3a5a', '#1a2a4a'], 'spots'),
  S('bonelobster', 'Bone lobster', 'lobster', .5, 16, ['wreck'], 'rare', ['#c8c0b0', '#d8d0c0', '#f0e8e0', '#b0a898', '#8a8070'], 'scales'),
  S('glassprawn', 'Glass prawn', 'shrimp', .12, 2, ['shallows', 'open'], 'common', ['#d8b0a0', '#e8c8b8', '#f4e8e0', '#e0a090', '#c08070'], 'bands'),
  S('abyssprawn', 'Abyss prawn', 'shrimp', .18, 4, ['abyss'], 'common', ['#8a1a1a', '#a02020', '#c04040', '#901818', '#600a0a'], 'plain'),
  S('isopod', 'Giant isopod', 'isopod', .35, 9, ['abyss', 'wreck'], 'uncommon', ['#8a8090', '#a09aa8', '#c8c0c8', '#8a8090', '#6a6070'], 'bands'),
  S('reefsquid', 'Reef squid', 'squid', .35, 5, ['shallows', 'kelp', 'open'], 'common', ['#c87a6a', '#e0a090', '#f0d8d0', '#d08a7a', '#a05040'], 'spots'),
  S('hooksquid', 'Hooked squid', 'squid', .5, 11, ['abyss'], 'uncommon', ['#4a0a14', '#6a1420', '#8a2a3a', '#5a1018', '#2a0a10'], 'plain', { arm: 1.4 }, { glow: true, eyeCol: '#e8e8a0' }),
  S('rockoctopus', 'Rock octopus', 'octo', .4, 9, ['kelp', 'shallows', 'wreck'], 'uncommon', ['#8a4a2a', '#a06040', '#d0a080', '#a05a38', '#5a2a10'], 'mottle'),
  S('toothworm', 'Toothworm', 'worm', .5, 7, ['wreck', 'abyss'], 'uncommon', ['#c08a8a', '#d8a8a0', '#f0d0c8', '#a06a6a', '#8a4a4a'], 'bands', {}, { mouth: '#4a1a1a' }),
  S('mouthbag', 'Mouthbag', 'blob', .25, 14, ['wreck', 'abyss'], 'rare', ['#5a6a50', '#7a8a6a', '#a0a890', '#6a7a58', '#3a4a30'], 'mottle'),
]);
export { DEPTH };
