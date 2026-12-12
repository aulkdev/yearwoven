#!/usr/bin/env node
/*!
# Third-party notices

## fflate

MIT License

Copyright (c) 2026 Arjun Barrett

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

## @streamparser/json

MIT License

Copyright (c) 2020 Juanjo Diaz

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

## Fonts

[Bricolage Grotesque](src/viewer/fonts/bricolage/OFL.txt) and
[Geist Mono](src/viewer/fonts/geist/OFL.txt) ship under the SIL Open Font
License 1.1. The linked notices include the copyright holders and full license
texts. The viewer embeds both notices and the site distributes them alongside
the fonts.
*/

// src/cli/apply.ts
import { mkdir as mkdir4, open as open3 } from "node:fs/promises";
import { homedir as homedir6 } from "node:os";
import { dirname as dirname6, join as join7 } from "node:path";

// src/core/copy.ts
var normal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
var compact = new Intl.NumberFormat("en-US", { notation: "compact" });
var date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
var number = (value) => (value >= 1e4 ? compact : normal).format(value);
var titles = [
  ["The Midnight Tinkerer", "The Night Shift Builder", "The Nocturnal Architect"],
  ["The Sunrise Sketcher", "The Early Commit", "The Dawn Patrol Engineer"],
  ["The Daylight Dabbler", "The Nine-to-Ship", "The Full-Time Collaborator"],
  ["The Evening Explorer", "The After-Hours Builder", "The Twilight Shipper"]
];
function fallbackTitle(s) {
  const hour2 = s.peakHours[0];
  const row = hour2 < 5 ? 0 : hour2 < 9 ? 1 : hour2 < 18 ? 2 : 3;
  const col = s.activeDays < 60 ? 0 : s.activeDays < 150 ? 1 : 2;
  return titles[row][col] + (s.badges.some((b) => b.id === "bilingual") ? " (Claude + Codex edition)" : "");
}
var moves = /* @__PURE__ */ new Map([
  ["edit", "editing files"],
  ["read", "reading code"],
  ["search", "searching"],
  ["shell", "running commands"],
  ["web", "browsing the web"],
  ["agent", "delegating to agents"],
  ["other", "other tools"],
  ["MCP tool", "using connected tools"]
]);
var sourceNames = { "claude-code": "Claude Code", codex: "Codex", "claude-web": "Claude", chatgpt: "ChatGPT" };
var modelNames = /* @__PURE__ */ new Map([
  ["claude-opus", "Claude Opus"],
  ["claude-sonnet", "Claude Sonnet"],
  ["claude-haiku", "Claude Haiku"],
  ["claude-fable", "Claude Fable"],
  ["gpt-astra", "GPT Astra"],
  ["gpt-sol", "GPT Sol"],
  ["gpt", "GPT"],
  ["o", "OpenAI o-series"]
]);
var clockHour = (hour2) => number(hour2).padStart(2, "0");
var copy = {
  cover: "Your year with AI",
  showingUp: "Showing up",
  rhythm: "Your rhythm",
  eras: "Your eras",
  built: "What you built",
  explored: "What you explored",
  bigOne: "The big one",
  rapidFire: "Rapid fire",
  crew: "Your crew",
  fuel: "Fuel",
  growth: "How you grew",
  badges: "Badges",
  title: "Your title",
  summary: "Your year in review",
  yourTop: "Your busiest times",
  topMoves: "Your top moves",
  topModels: "Your top models",
  topProjects: "Your top projects",
  topTopics: "Your top topics",
  share: (source4, share) => sourceNames[source4] + " " + Math.round(share * 100) + "%",
  moveLabel: (category) => moves.get(category) ?? "other tools",
  months: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
  weekdays: "Sun Mon Tue Wed Thu Fri Sat".split(" "),
  hour: (h) => clockHour(h) + ":00",
  emoji: "\u2728",
  model: (family) => modelNames.get(family) ?? "Other",
  category: "Other interests",
  mcp: "MCP tool",
  era: (i2) => `Chapter ${number(i2 + 1)}`,
  localTopics: "Topics counted on this machine's data",
  coverage: (from, to, claude) => `Detailed data: ${date.format(new Date(from))} \u2013 ${date.format(new Date(to))}` + (claude ? " (Claude Code keeps 30 days)" : ""),
  projectCoverage: "Project costs only cover detailed transcripts (Claude Code keeps 30 days by default)",
  year: (year) => new Intl.NumberFormat("en-US", { useGrouping: false }).format(year),
  sessions: (n) => `${number(n)} ${n === 1 ? "session" : "sessions"}`,
  days: (n) => `${number(n)} active ${n === 1 ? "day" : "days"}`,
  streak: (n) => `${number(n)}-day streak`,
  hours: (n) => n < 0.5 ? "Under an hour" : `About ${number(Math.round(n))} ${Math.round(n) === 1 ? "hour" : "hours"}`,
  peak: ([start, end]) => `${clockHour(start)}:00\u2013${clockHour(end)}:00`,
  move: (category, count3) => `Most-used move: ${moves.get(category) ?? "other tools"} \xB7 ${number(count3)} ${count3 === 1 ? "time" : "times"}`,
  projects: (n) => `${number(n)} ${n === 1 ? "project" : "projects"}`,
  commits: (n) => `${number(n)} ${n === 1 ? "commit" : "commits"}`,
  biggest: (d) => {
    const when = date.format(new Date(d.date));
    const prompts = number(d.prompts) + (d.prompts === 1 ? " prompt" : " prompts");
    return when === "Jan 1" ? `You opened the year with ${prompts} on Jan 1` : `${prompts} on ${when}`;
  },
  session: (minutes) => {
    const total = Math.round(minutes);
    const h = Math.floor(total / 60), m = total % 60;
    const parts = [h && number(h) + (h === 1 ? " hour" : " hours"), m && number(m) + (m === 1 ? " minute" : " minutes")];
    return `Your longest session: ${parts.filter(Boolean).join(" ") || "under a minute"}.`;
  },
  tokens: (n) => `${number(n)} tokens`,
  cost: ({ usd }) => `\u2248 ${copy.price(usd)} of compute at API list prices`,
  price: (usd) => {
    const price = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: usd >= 100 ? 0 : 2
    }).format(usd);
    return price;
  },
  growthLine: (s) => {
    const { early, late } = s.growth.sessionMinutes;
    if (!early && !late) {
      const { autonomy, interruptsPerSession } = s.growth;
      if (autonomy.early || autonomy.late)
        return `Tool calls per prompt went from ${number(autonomy.early)} to ${number(autonomy.late)}.`;
      return `Interruptions per session went from ${number(interruptsPerSession.early)} to ${number(interruptsPerSession.late)}.`;
    }
    return `Average session length went from ${number(early)} to ${number(late)} minutes.`;
  },
  why: (s) => s.hours.some(Boolean) ? `Your busiest stretch was ${copy.peak(s.peakHours)}.` : `You showed up on ${number(s.activeDays)} days.`
};
function interpolate(line, values, stat3) {
  if (new RegExp("\\p{N}", "u").test(line)) return "";
  let used = false;
  let valid2 = true;
  const text2 = line.replace(/\{([^{}]+)\}/g, (_, key2) => {
    const name4 = key2 === "stat" && stat3 ? stat3 : key2;
    const value = values.get(name4);
    if (value === void 0 || stat3 !== void 0 && stat3 !== name4) {
      valid2 = false;
      return "";
    }
    used = true;
    return number(value);
  });
  return valid2 && (stat3 === void 0 || used) && !/[{}]/.test(text2) ? text2 : "";
}

// src/core/common-words.ts
var common = new Set(`
a abhorrence abilities able abode abominable about above abroad absence absent absolute absolutely absurd
accent accept acceptable acceptance accepted access accessibility accessible accident accidentally
accompanied accomplished accomplishments according accordingly account accounts accused accustomed
acknowledge acknowledged acknowledgment acquaintance acquainted across act acted acting action actions
active activity actual actually acute acutely add added adding addition address addressed addresses
addressing adds admin admirable admiration admire admired admit admitted advance advanced advantage
advantages adventure adventures advertisement advice advisable advise affair affairs affect affected
affection affectionate affections afford afforded afraid after afternoon afterwards again against age
agent agents agitated agitation ago agree agreeable agreed ai aid air alacrity alarm alarmed alarming
alive all allow allowance allowed allowing alluded allusion almost alone along aloud already also altar
alteration altered although altogether always am amazement amends amiable amid among amongst amount amuse
amused amusement amusing an analysis analytics analyze and anger angle angry animal animated announce
announced another answer answered answering anxiety anxious any anybody anyone anything apartment api
apis apologize apology app apparently appear appearance appeared appearing appears application
applications applied apply applying appointment apprehension approach approached approaching approbation
approve apps architecture archive archives are argument arguments arise arisen arising arm armchair arms
army arose around arranged arrangement array arrays arrest arrested arrival arrived art article articles
as ascended ashamed aside ask asked asking asleep aspect assembled assembly assert assets assist
assistance assistant assistants assisted assume assurance assurances assure assured assuring astonished
astonishment at ate attached attachment attack attacked attempt attempted attempting attempts attend
attended attending attention attentions attentive attracted attractions attributed audio aunt auth
authentication author authority authorization automate automated automation averse avoid awake awakened
aware away awful awkward bachelor back backed backend backup backups backward bad bag ball balls band
bank banker bar bare barred basic basics batch be bear bearing bears beat beaten beauties beautiful
beauty became because become becomes bed bedroom been before beg began beggar begged begging begin
beginning begins begun behaved behaviour behind being belief believe believed believing bell belonged
belongs below beneath benefit bent beside besides best bestow bestowed betrayed better between beyond big
bill bird birds birth bit bitter bitterness black blame bless blind blinds blood blow blue blush blushed
board boards boast body bonnet book books boot boots bore born borne bot both bots bottom bought bound
bow bowed box boxes boy brain branch branches brandy brave break breakfast breaking breast breath
breathing bred breeding bricks bride bridegroom bridge briefly bright brightly brilliant bring bringing
brings broad broke broken brother brought brow brown browser browsers bug bugs build builders building
builds built bundle bundles bureau buried burned burning burst bushes busiest business busy but buttoned
buy by bye cab cabman cache caching calendar call called calling calm came camera camp can cannot cap
capable capital carbuncle card cards care cared careful carefully carriage carriages carried carry
carrying cart case cases cast catch caught cause caused causes cd ceased ceiling cellar censure centre
century ceremony certain certainly certainty chain chair chaise chamber chance change changed changes
character characteristic characteristics characters charge charged charm charming charms chase chat
chatbot chats check checked checking checklist checks cheeks cheerful cheerfulness cheetah chest chief
chiefly child children chin choice choose chooses chose chosen chuckled church ci cigar cigars circle
circumstance circumstances city civil civilities civility clad claim claims clay clean clear cleared
clearing clearly clergyman clever cli client clients cloak clock close closed closely closing cloth
clothes cloud clouds club clue coach coachman coat cocked code coder coders codes coding coffee cold
coldly collar collection colonel colour coloured column come comes comfort comfortable coming command
commands commendation commission commit commits committed common commonplace communicate communicated
communication companion companions company comparatively compared comparison compassion compelled
competition compile compiler complacency complain complaisance complete completed completely complexion
compliment compliments component components composed composure comprehend conceal concealed conceit
conceited conceive concern concerned concerning concerns conclude concluded conclusion conclusions
condescended condescension condition conditions conduct confess confessed confession confidence config
configuration configurations configure confined confused confusion congratulate congratulations
conjecture conjectured connected connection connections conscience conscious consciousness consent
consequence consequently consider considerable considerably consideration considered considering
consolation console constant construction consult consulting contain contained contemplation contempt
content contents context contexts continually continue continued contrary contrast control controls
convenience convenient conversation conversations converse conveyed conviction convince convinced cooking
cool cord core corner coroner coronet corps correct correspondence corridor cost costs couch could
countenance country county couple courage course court courtesy cousin cousins cover covered create
created creation creative creature credit cried crime criminal cripple critical crop cross crossed crowd
crowded cruel cruelly cruelty cry css csv cunning cup curiosity curious curled custom customer cut dad
daily dance danced dances dancing danger dangerous dare dared daring dark darkness dashboard dashed data
database databases date dated dates daughter daughters day days de dead deadly deal dear dearest death
debt debts debug debugger debugging deceive deceived decide decided decidedly declaration declare
declared decline declined deduce deduced deduction deed deep deeper deepest deeply defect defects
deference deficient definite degree delay delayed delicacy delicate delight delighted delightful demo
demos den denial denied deny departure depend depended dependence deploy deployment deployments deprived
descended descending describe described description deserted deserve deserved design designed designer
designs desirable desire desired desirous desktop despair desperate destined destroyed detail details
detective determine determined dev developer developers development device devices devil devoted dialogue
did didn die died difference different differently difficult difficulty diffidence digital dignity dim
dimly dine dined dining dinner direct directed direction directions directly directories directory dirty
disadvantage disagreeable disappearance disappeared disappointed disappointment disapprobation
discoloured discourse discover discovered discovery discretion discuss discussion disdain disgrace
disgraceful disguise disgust dish dislike disliked dismissed display displayed displeasure disposed
disposition dissatisfied distance distant distinct distinction distinctly distinguish distinguished
distress distressed distressing disturb disturbance disturbed divided do doc docs doctor document
documentation documents does dog doing domain domestic don done door doors double doubt doubted doubtless
doubts down download downloads downstairs dozen draft dragged draw drawer drawing drawn dread dreaded
dreadful dream dress dressed dressing drew dried drink drive driven driver driving drop dropped drove
drug due dull during dust duties duty dwelling dwelt dying each eager eagerly eagerness ear earlier
earliest early earn earnest earnestly ears earth ease easier easily east easy eat economy edge edit
editing editor editors education effect effects effort efforts eight either elapsed elder elderly eldest
elegance elegant eleven eligible elopement else elsewhere email embarrassed embarrassment emerged emotion
employed employment empty encourage encouraged encouragement encouraging end endeavour endeavoured
endeavouring endeavours ended endured enemy energetic energy engage engaged engagement engagements
engaging engine engineer engines engrossed enjoy enjoyment enough entail entailed enter entered entering
entertain entertained entertainment entirely entrance entreat entreaties entreaty enumerating envelope
environment environments equal equally errand error errors escape escaped especially essential
established establishment estate estates esteem esteemed estimation even evening evenings event events
eventually ever every everybody everyone everything evidence evident evidently evil evils exact exactly
examination examine examined examining example examples exceedingly excellent except excessive
excessively excited excitement exclaimed excuse execution exercise exertion existence expect expectation
expectations expected expecting expedition expense expenses experience experienced experiment experiments
explain explained explaining explanation export expose exposed exposing exposure express expressed
expressing expression expressions extended extension extensions extent extraordinary extreme extremely
eye eyes face faced fact facts fail failed faint fainted fair fairly fall fallen falling false falsehood
familiar families family fancied fancies fancy fantastic far fare farm farther fashion fast fastened fat
fate father fault faults favour favourable favourite fear feared fearful fears feature features fee
feedback feel feeling feelings feet felicity fell fellow felt female fetch few field fields fierce
fifteen fifty fight figure figures file files fill filled filter filters final finally find finding finds
fine finer finger fingers finish finished fire fireplace firm first fish fishing fit fitted five fix
fixed fixes fixing flatter flattered flew flight flirting floor flow flows fly flying focus folded folder
folders folk follow followed following follows folly fond font fonts fool foolish foot footing for
forbearance forbid force forced forehead foresight forever forget forgive forgot forgotten form formal
format formatting formed former formerly formidable forming forms forth fortnight fortunate fortune forty
forward foul found founded four fourteen fourth framework frameworks free freedom freely frequent
frequently fresh friend friendly friends friendship frightened frock from front frontend frost full
fuller fully fun function functions funny furnish furnished furniture further future gain gained
gallantry gallery game games gang garden gas gasped gate gather gathered gave gaze gazed gazing geese
gems general generally generation generator generic generous genius gentle gentleman gentlemanlike
gentlemen gently gesture get gets getting gigantic gipsies girl girls git give given gives giving glad
glance glanced glancing glass glasses glimpse global gloom glove go goes going gold golden gone good
goodness goose got governess gown gracious gradually graph graphics grasp grasped grass grateful
gratefully gratified gratifying gratitude grave gravel gravely gravity great greater greatest greatly
green grew grey grief grieved grievous grip grizzled groom ground grounds group grow growing grown guard
guarded guess guessed guest guide guides guilt guilty guinea gun habit habits had hair half hall hand
handed handkerchief hands handsome hanging hansom happen happened happens happiest happily happiness
happy hard hardened hardly harm has haste hastened hastily hasty hat hate hated have having he head
headed heads headstrong health hear heard hearing heart heartily hearty heaven heavens heavily heavy
heels height heightened held help helper helpers her here hers herself hesitated hesitation hide high
higher highest highly hills him himself hint his history hold holder holding hole home honour honourable
honoured hope hoped hopeless hopes hoping horrible horrid horror horse horses host hosting hot hotel hour
hours house household housekeeper houses how however html http https huge human humanity humble humility
humour humoured hundred hung hunting hurried hurriedly hurry hurrying hurt husband hydraulic i icon icons
idea ideas idle if ignorance ignorant ill image images imaginary imagination imagine imagined immediate
immediately immense impatience impatient impatiently impertinence impertinent import importance important
imports impossible impressed impression improbable impropriety improved improvement improvements
imprudence imprudent impulse in incapable incident incidents inclination inclined income inconvenience
increase increased increasing incredulity indebted indeed independence independent index indexing
indicated indifference indifferent indignation induce inducement indulge indulgence inferences inferior
infinitely influence info inform information informed initials injured injuries injury injustice ink inn
innocence innocent input inputs inquire inquired inquiries inquiring inquiry insensibility inside insist
inspection inspector install installation instance instant instantly instead instructions instrument
insufficient integration integrations intelligence intelligent intended intending intention intentions
intercourse interest interested interesting interface interfaces interfere interference internet
interrupt interrupted interruption intervals interview intimacy intimate into introduce introduced
introducing introduction intrusion invaluable invariably invent investigation invitation invite invited
iron is issue issues it its itself jacket java javascript jealousy jewel job jobs join joined joining
joke joking journey joy js json judge judged judgment jury just justice justified justify keen keenest
keenly keep keeper keeping keeps kept key keys keyword keywords killed kind kindly kindness kingdom kit
kitchen kits knee knees knew know knowing knowledge known knows labour lad ladies lady laid lamp land
landlord lane language languages lantern lap large larger largest last late lately later latter laugh
laughed laughing laughter law lawn lawyer lay laying layout layouts lead leading leads leaned leaning
learn learned learning learnt least leather leave leaves leaving led left leg legal legs leisure length
lens less lest let letter letters letting liberal liberty libraries library lie lies life light like
liked likelihood likely likes likewise limbs limits line lined lines link links lip lips list listen
listened listening lists lit little live lived lively lives living local lock locked lodge lodgings log
logging login logs lonely long longed longer look looked looking looks loose lose loss lost lot loud
loudly lounging love loved lovely lover lovers loves loving low lower luck lucky lunch lying machine
machines mad madam made maid maiden main make makes making mamma man manage managed management manager
manner manners mantelpiece many map maps mark markdown marked market marks marriage married marry
marrying mask massive master match material materially matrimony matter matters may me mean meaning means
meant meantime meanwhile measure measures media medical meet meeting melancholy member memory men mend
mention mentioned mentioning menu mercenary mere merely merit merry message messages messaging met metal
metallic method methods metrics middle midnight might mile miles militia milk mind minds mine minor
minute minutely minutes miserable misery misfortune misfortunes miss missed missing mistake mistaken
mistress mixed mixture mobile mode model models modern modesty module modules moment momentary moments
money month months moral more moreover morning morrow mortification mortified mortifying most mother
motion motive motives mouth move moved moving much mud murder murderer murmured music must mutual my
myself mysterious mystery name named names narrative narrow natural naturally nature natured nay near
nearer nearest nearly neat necessarily necessary necessity neck need needed neglect neighbour
neighbourhood neighbouring neighbours neither nephew nerves nervous network never new newly news
newspaper next nice nicely niece nieces night nine no noble nobody node noise none nonsense nor north
nose not note notes nothing notice noticed notification notifications notion novel novels novelty now
number numerous obeyed object objection objections objects obligation obligations oblige obliged obliging
observation observe observed observer observing obstinate obtained obvious occasion occasional
occasionally occasions occupation occupied occur occurred occurrences odd of off offence offended offer
offered offers office officer officers offices official often old older on once one ones online only onto
open opened opening openly opinion opinions opium opportunity opposed opposite or orange order ordered
orders ordinary original other others otherwise ought our ourselves out output outside over overcome owe
owed own owner paced pack package packages page pages paid pain painful pains paint pair pale palm panel
papa paper papers pardon parents parish park parlour parser parsing parsonage part parted partial
partiality particular particularly particulars parties parting partner parts party pass passage passed
passing passion past path patience patient patroness pattern patterns pause paused pavement pawnbroker
pay paying peace peculiar peeped pen pennies people perceive perceived perfect perfectly perform
performance performed perhaps period permission perplexity person persona personal personas persons
persuade persuaded persuasion perverseness pew philosophy photo photograph photos pianoforte picked
picture piece pipe pips pistol pitch pitiable pity place placed places plain plainly plan planning plans
plantation platform platforms play playing pleasant please pleased pleasing pleasure pleasures plenty
plot plugin plugins plumber pocket pockets point pointed pointing points poison police polite politeness
pool poor popular portion position positive possess possession possibility possible possibly post posts
pounds power powerful powers practical practice praise pray precaution preceding precious prefer
preference prejudice premises prepare prepared preparing presence present presentation presented
presently presents preserve preserved press pressed pressing presume presumption pretend pretensions
pretty prevailed prevent prevented preview previous price pride principal principally principle print
printed printing prison prisoner private probability probable probably problem problems proceed proceeded
proceeding process processes processing produce produced product production productivity products
profession professional professions profile program programming programs progress project projects
promise promised promises promising prompt prompts pronounce pronounced proof proper properly property
proportion proposal proposals propose proposed proprietor propriety prospect protested protesting
prototype prototypes protruding proud prove proved provide provided provoke provoked public publish pull
pulled punishment purchase purpose purposely pursue pursued pursuit pushed put putting puzzled python
qualities quality quarrel quarrelling quarter quarters queries query quest question questioning questions
queue quick quickly quiet quietly quit quite quitted quitting rage rain raise raised raising ran rang
rank rapid rapidity rapidly raptures rat rate rather rational rattle rattled reach reached reaching read
reader readily reading readme ready real really reason reasonable reasoner reasoning reasons recall
recalled receive received receiving recent reception recognised recollect recollected recollecting
recollection recollections recommend recommended record records recover recovered recovering red reduced
refactor refactoring reference referred reflect reflection reflections refreshment refusal refuse refused
refusing regard regiment regret regretted regular rejected rejoice rejoiced relate related relating
relation relations relationship relative release releases relief relieved rely remain remained remaining
remains remark remarkable remarkably remarked remarks remember remembered reminded removal remove removed
rendered renewal renewed repeat repeated repeatedly repeating replied reply report reports represent
represented reproach reputation request requests required requiring research resemblance resentment
reserve reserved residence resigned resist resolution resolved resolving respect respectability
respectable respects response responses rest restraint result results retained retired return returned
returning returns revealed review reviewing reviews revolver reward rich rid ridicule right ring rise
risen rising risk river road roads robbery rolled romantic roof room rooms rope rose rough round roused
route routes row rude ruin rule run running runs rush rushed rushing sacrifice sad safe safely safety
said sake salary salesman sallow same sample samples sandbox sank sat satisfaction satisfactory satisfied
satisfy save saved saving saw say saying says scandal scarcely scattered scene scenes scent scheme
schemes school scoundrel scream screamed screen script scripts scruples sea search season seat seated
second secrecy secret secure secured security see seeing seek seeking seem seemed seems seen sees seized
seldom self selfish sell send sense senses sensible sent sentence sentiment sentiments separate separated
separation series serious seriously servant servants serve served server servers service services session
sessions set settings settle settled settling setup seven several severe sex shade shadow shake shaken
shaking shall shame shape share shared sharing sharp shattered she sheet shelf shell shining ship shire
shirt shock shocked shocking shoes shone shook shop short shortly shot should shoulder shoulders shouted
show showed showing shown shows shrieked shrugged shut shutters sick side sideboard sides sight sign
signal signature signs silence silent silently silk sill silly similar simple since sincere sincerely
sing single singular sinister sink sinking sir sister sisters sit site sites sitting situated situation
six sixteen size sketch skill sleep sleeve sleeves slept slight slightly slip slipped slow slowly sly
small smallest smell smile smiled smiles smiling smoke snake sneer snow so society sofa softened software
sold sole solely solemn solemnity solicitude solid solution solve solved some somebody someone something
sometimes somewhat somewhere son song soon sooner sorrow sorry sort sought soul sound sounds source
sources south sovereign space spare spared speak speaking speaks special speech speedily spend spending
spent spirit spirits spite splendid spoke spoken sport spot sprang spread spring springing sql square
stable stack stage staggered stains stair stairs stand standard standards standing stands stared staring
start started starter starting startled stat state stated stately statement station statistics stats
status stay stayed staying steady step stepfather stepped steps steward stick still stirring stock stone
stones stood stop stopped storage story stout straight strange stranger strangers stream street streets
strength stretched strike striking strong stronger strongly struck struggle struggled study studying
stupidity style styles subject subjects submit submitted subtle succeed succeeded success successful such
sudden suddenly suffer suffered sufficient sufficiently suggest suggested suggestive suicide suit suited
sum summary summer summoned summons sun sundial sunk superior supper supply support suppose supposed
supposing supposition sure surely surprise surprised suspect suspected suspense suspicion suspicions
suspicious swear sweet sweetness swept swiftly swinging syllable sympathy symptom sync system systems
table tables tail take taken takes taking talents talk talked talking tall tapping task tasks taste
taught tea teach team teams tears teasing teeth telegram tell telling temper tempered template templates
temptation tempted ten tender terminal terms terrible terribly terror test testing tests text than thank
thanked thankful thanking thanks that the their them theme themes themselves then theories theory there
therefore these they thick thief thin thing things think thinking thinks third thirty this thither
thoroughly those though thought thoughts thousand threatened three threw throat through throw throwing
thrown thrust thumb thus tickets tide tie tied till time times tint tinted tips tired to tobacco together
token tokens told tolerable tolerably tone tongue too took tool toolkit tools top topic topics tore
tossed totally touch touched tour towards town trace traced traces track tracker tracking tracks trade
tragedy train training tranquillity translation trap travelled travellers travelling treasure treat
treated treatment tree trees trick tried trifle trifling triumph trivial trouble trousers true truly
trust trusted truth try trying ts turn turned turning tut twelve twelvemonth twenty twice twisted two
type types typescript typewritten ui ulster unable unaffected uncertain uncivil uncle uncomfortable
uncommon uncommonly under understand understanding understood undoubtedly uneasiness uneasy unexpected
unfolded unfortunate unfortunately unhappy unique unit unite united unjust unknown unless unlike unlikely
unlocked unlucky unnatural unnecessary unpleasant unreasonable until unusual unwelcome unwilling up
update updates upon upper upstairs urged us use used useful useless user users using usual usually
utilities utility utmost utter uttered utterly ux vacancy vacant vague vain validation valuable value
valued vanish vanished vanity varied variety various veil ventilator venture ventured verdict version
versions very vestibule vexation vexed vice victim video videos view viewer views village villain
violence violent violently virtue visible visit visited visiting visitor visitors visits visual voice
volume voluntarily vulgar waistcoat wait waited waiter waiting walk walked walking walks wall walls
wander wandered wandering want wanted wanting wants warm warmly warmth warn warning was watch watched
watching water way ways we weak weakness wealth weapon wear weary weather web website websites wedding
week weeks weight welcome welcomed welfare well went were west wet what whatever wheels when whence
whenever where wherever whether which while whiskers whisper whispered whist whistle white who whole
wholly whom whose why wide wife wild will willing willingly wind winding window windows wine wing winter
wise wisely wisest wish wished wishes wishing wit with withdrew within without witness woman women won
wonder wondered wonderful wonderfully wondering wood wooden woods word words wore work worked workflow
workflows working workspace workspaces world worn worse worst worth worthy would wouldn wound wretched
wrist write writer writing written wrong wrote yard yards year yearbook years yellow yes yesterday yet
you young younger youngest your yours yourself yourselves youth
`.trim().split(/\s+/));
function projectTokens(label) {
  return label.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2").toLowerCase().split(/[-_./\s]+/).filter(Boolean);
}
function commonWord(word) {
  return common.has(word.toLowerCase());
}

// src/core/public-guard.ts
var sensitiveWords = [
  "health",
  "medical",
  "diagnosis",
  "therapy",
  "medication",
  "legal",
  "lawyer",
  "lawsuit",
  "divorce",
  "diagnoses",
  "therapies",
  "medications",
  "lawyers",
  "lawsuits",
  "divorces",
  "finance",
  "financial",
  "salary",
  "debt",
  "bank",
  "employer",
  "client",
  "relationship",
  "dating",
  "pregnancy",
  "finances",
  "salaries",
  "debts",
  "banks",
  "banking",
  "employers",
  "clients",
  "relationships",
  "pregnancies",
  "money",
  "loan",
  "loans",
  "tax",
  "taxes"
];
function guardContext(s, e, hidden) {
  return {
    projectLabels: [.../* @__PURE__ */ new Set([
      ...s.projects.map((p) => p.label),
      ...Object.keys(s.cost.byProject),
      s.longestSession.project ?? ""
    ])],
    extraTerms: [...hidden, ...e?.topics.flatMap((t) => [t.label, ...t.match.filter((word) => !commonWord(word))]) ?? []]
  };
}
var lookalikes = /* @__PURE__ */ new Map();
for (const [latin, variants] of Object.entries({
  a: "\u0430\u03B1",
  b: "\u0432\u03B2",
  c: "\u0441\u03F2",
  d: "\u0501",
  e: "\u0435\u03B5",
  h: "\u043D\u03B7",
  i: "\u0456\u03B9",
  j: "\u0458",
  k: "\u043A\u03BA",
  l: "\u04CF",
  m: "\u043C\u03BC",
  n: "\u043F",
  o: "\u043E\u03BF",
  p: "\u0440\u03C1",
  s: "\u0455",
  t: "\u0442\u03C4",
  v: "\u03BD",
  x: "\u0445\u03C7",
  y: "\u0443\u03C5",
  z: "\u03B6"
})) {
  for (const variant of variants) lookalikes.set(variant, latin);
}
function fold(text2) {
  return text2.normalize("NFKC").toLowerCase().normalize("NFD").replace(/[\p{M}\p{Cf}]/gu, "").replace(/[\p{Script=Cyrillic}\p{Script=Greek}]/gu, (ch) => lookalikes.get(ch) ?? ch);
}
function forms(text2) {
  const words = text2.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return { literal: text2.trim(), words: " " + words + " ", compact: words.replaceAll(" ", "") };
}
function matchingTerm(value, terms, projects = false) {
  return terms.find((term) => {
    const needle = forms(fold(term));
    if (!needle.compact) return !!needle.literal && value.literal.includes(needle.literal);
    const found = [...needle.compact].length < 5 ? value.words.includes(needle.words) || projects && value.words.includes(" " + needle.compact + " ") : value.compact.includes(needle.compact);
    if (found || !projects) return found;
    return projectTokens(term).some((token2) => [...token2].length >= 4 && !commonWord(token2) && value.words.includes(forms(fold(token2)).words));
  });
}
function matchingWord(text2, terms) {
  const words = forms(fold(text2)).words;
  return terms.find((term) => words.includes(" " + term + " "));
}
var url = /\bwww\.|[\p{L}\d-]+\.(?:com|net|org|io|dev|ai|co|app|me|de|uk|fr|eu|us|ca|au|info|biz|xyz|gg|sh)\b|\w+:\/\//iu;
var sensitive = /diagnos|therapy|lawsuit|divorce|salary|debt|pregnan|medicat|client|employer/i;
var key = /(?:\bsk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza|bearer\s+)[\w-]{6,}/i;
var token = /[\w-]{32,}|[a-f\d]{24,}|(?:api[_ -]?key|token|password|secret)\s*[:=]|-----BEGIN .*PRIVATE KEY/i;
function guardPublic(text2, ctx, onMatch) {
  const value = fold(text2);
  const normalized = forms(value);
  function reject(reason, term) {
    onMatch?.(term);
    return { ok: false, reason };
  }
  const project = matchingTerm(normalized, ctx.projectLabels, true);
  if (project) return reject("project", project);
  const topic = matchingTerm(normalized, ctx.extraTerms) ?? matchingWord(value, sensitiveWords) ?? value.match(sensitive)?.[0];
  if (topic) return reject("topic", topic);
  if (value.includes("@")) return reject("email", "@");
  if (key.test(value) || token.test(value)) return reject("key", "[redacted]");
  const link = value.match(url);
  if (link) return reject("url", link[0]);
  const slash = value.match(/[\\/]/);
  if (slash) return reject("path", slash[0]);
  const tool = value.match(/mcp(?:__|\s*:)/i);
  if (tool) return reject("tool", tool[0]);
  return { ok: true };
}

// src/core/phrases.ts
var patterns = {
  thanks: /\b(?:thanks|thank\s+you|ty)\b/gi,
  please: /\b(?:please|pls)\b/gi,
  sorry: /\bsorry\b/gi,
  wait: /\bwait\b/gi,
  perfect: /\bperfect\b/gi,
  wtf: /\bwtf\b/gi,
  lgtm: /\blgtm\b/gi,
  again: /\bagain\b/gi
};
var phraseKeys = Object.keys(patterns);
function countPhrases(text2) {
  const prose = text2.split("```").filter((_, i2) => i2 % 2 === 0).join(" ");
  const hits = {};
  for (const key2 of phraseKeys) {
    const count3 = prose.match(patterns[key2])?.length;
    if (count3) hits[key2] = count3;
  }
  return hits;
}

// src/core/stat-values.ts
var basic = {
  prompts: (s) => s.prompts,
  sessions: (s) => s.sessions,
  activeDays: (s) => s.activeDays,
  "longestStreak.days": (s) => s.longestStreak.days,
  "biggestDay.prompts": (s) => s.biggestDay.prompts,
  commits: (s) => s.commits.count,
  "tokens.total": (s) => s.tokens.total
};
for (const key2 of phraseKeys) basic[key2] = (s) => s.phrases[key2];
var transcript = {
  interrupts: (s) => s.interrupts,
  toolCalls: (s) => s.toolCalls,
  activeHours: (s) => s.activeHours,
  "longestSession.minutes": (s) => s.longestSession.minutes
};
var aliases = /* @__PURE__ */ new Map([
  ["longestStreak", "longestStreak.days"],
  ["biggestDay", "biggestDay.prompts"],
  ["commits.count", "commits"],
  ["tools", "toolCalls"]
]);
for (const key2 of phraseKeys) aliases.set("phrases." + key2, key2);
var canonicalStatKeys = Object.keys({ ...basic, ...transcript });
var statKeys = [...canonicalStatKeys, ...aliases.keys()];
var canonicalStat = (key2) => aliases.get(key2) ?? key2;
var growthDays = 90;
function transcriptCoverage(coverage2) {
  const ranges = [coverage2["claude-code"], coverage2.codex].filter((c) => c?.transcriptFrom);
  const since = ranges.map((c) => c.transcriptFrom).sort().at(-1) ?? "";
  const until = ranges.map((c) => c.transcriptTo ?? c.to).sort()[0] ?? "";
  const days = (Date.parse(until) - Date.parse(since)) / 864e5 + 1;
  return { since, until, available: days >= 30, comparable: days >= 2 * growthDays };
}
function statValues(s, coverage2 = s.coverage) {
  const transcripts3 = transcriptCoverage(coverage2).available;
  const values = new Map(Object.entries(transcripts3 ? { ...basic, ...transcript } : basic).map(([key2, read]) => [key2, read(s)]));
  for (const [alias, key2] of aliases) {
    const value = values.get(key2);
    if (value !== void 0) values.set(alias, value);
  }
  return values;
}

// src/core/enrichment.ts
var enrichmentLimit = 256 * 1024;
var emojiPattern = new RegExp("^\\p{RGI_Emoji}$", "v");
function record(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function candidate(raw, start) {
  let depth = 0, quoted = false;
  for (let i2 = start; i2 < raw.length; i2++) {
    const ch = raw[i2];
    if (quoted && ch === "\\") i2++;
    else if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "{" || ch === "[")) {
      if (++depth > 16) throw new Error("Enrichment exceeds maximum depth of 16");
    } else if (!quoted && (ch === "}" || ch === "]") && --depth === 0) {
      try {
        const data = JSON.parse(raw.slice(start, i2 + 1));
        if (record(data) && Object.hasOwn(data, "schemaVersion")) return data;
      } catch {
      }
      return;
    }
  }
}
function firstObject(raw) {
  if (raw.length > enrichmentLimit || new TextEncoder().encode(raw).length > enrichmentLimit)
    throw new Error("Enrichment exceeds 256 KB");
  const fence = /```json\s*([\s\S]*?)```/i.exec(raw);
  for (const body of fence ? [fence[1], raw] : [raw]) {
    for (const match of body.matchAll(/\{(?=\s*")/g)) {
      const data = candidate(body, match.index);
      if (data) return data;
    }
  }
  throw new Error("Expected an enrichment JSON object with schemaVersion");
}
function cleanText(input) {
  const controls = new RegExp("(?<=\\p{Extended_Pictographic}[\\uFE0F\\p{Emoji_Modifier}]*)(\\u200d)(?=\\p{Extended_Pictographic})|[\\p{Cc}\\p{Cf}]", "gu");
  return input.replace(/\s/gu, " ").replace(controls, "$1").replace(/ +/g, " ").trim();
}
function shorten(label, max2) {
  const prefix = [...label].slice(0, max2).join("");
  const end = prefix.lastIndexOf(" ");
  return (end > 0 ? prefix.slice(0, end) : [...prefix].slice(0, max2 - 1).join("")) + "\u2026";
}
function date2(value, year) {
  return typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && (year === void 0 || value.startsWith(year + "-")) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}
function parseEnrichment(raw, year, paths) {
  const data = firstObject(raw);
  if (data.schemaVersion !== 1) throw new Error("Expected enrichment schemaVersion 1");
  const value = { schemaVersion: 1, topics: [], eras: [], rapidFire: [] };
  const dropped = [];
  function drop(path, reason) {
    dropped.push({ path, reason });
    return void 0;
  }
  function text2(input, path, max2, min = 1, truncate = false) {
    if (typeof input !== "string") return drop(path, "expected text");
    const clean = cleanText(input);
    const length = [...clean].length;
    if (length > max2 && truncate) {
      drop(path, "truncated");
      return shorten(clean, max2);
    }
    if (length < min || length > max2) return drop(path, `expected ${min}\u2013${max2} characters`);
    return clean;
  }
  function line(input, path, max2, stat3, truncate = false) {
    const clean = text2(input, path, max2, 1, truncate);
    if (!clean) return;
    const keys2 = [...clean.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);
    if (keys2.some((key2) => !statKeys.includes(key2))) return drop(path, "unknown stat key");
    if (stat3 && (!keys2.length || keys2.some((key2) => key2 !== stat3))) return drop(path, "expected placeholder for declared stat");
    const rest = clean.replace(/\{[^{}]+\}/g, "");
    if (/[{}]/.test(rest)) return drop(path, "invalid placeholder");
    if (new RegExp("\\p{N}", "u").test(rest)) return drop(path, "digits outside placeholders");
    return clean;
  }
  function tier2(input, path, max2 = 140, stat3) {
    if (!record(input)) return drop(path, "expected public and reveal lines");
    const broad = line(input.public, path + ".public", max2, stat3);
    const reveal = line(input.reveal, path + ".reveal", max2, stat3, max2 === 48);
    if (broad && reveal) return { public: broad, reveal };
  }
  function add(list2, item, path) {
    paths?.set(item, path);
    list2.push(item);
  }
  const totals = { topics: 0, eras: 0, rapidFire: 0 };
  function items(key2, cap, visit) {
    const list2 = data[key2];
    if (!Array.isArray(list2)) return drop(key2, "expected array");
    totals[key2] = list2.length;
    if (list2.length > cap) drop(key2, "ignored entries after " + cap);
    list2.slice(0, cap).forEach((item, i2) => {
      const path = key2 + "[" + i2 + "]";
      if (record(item)) visit(item, path);
      else drop(path, "expected object");
    });
  }
  items("topics", 32, (item, path) => {
    const category = text2(item.category, path + ".category", 48);
    if (category && new RegExp("[{}]|(?<!\\p{L})\\p{N}(?!\\p{L})|\\p{N}[^\\p{L}]*\\p{N}", "u").test(category.normalize("NFKC")))
      return drop(path + ".category", "invalid category");
    const label = text2(item.label, path + ".label", 48, 1, true);
    const keywords = item.match;
    if (!Array.isArray(keywords)) return drop(path + ".match", "expected keyword array");
    if (keywords.length > 12) drop(path + ".match", "ignored entries after 12");
    const match = /* @__PURE__ */ new Set();
    keywords.slice(0, 12).forEach((entry, i2) => {
      const word = text2(entry, path + ".match[" + i2 + "]", 48, 3);
      if (word) match.add(word);
    });
    if (!match.size) return drop(path + ".match", "no valid keywords");
    if (item.count !== void 0) drop(path + ".count", "counted locally");
    if (category && label) add(value.topics, { category, label, match: [...match] }, path);
  });
  items("eras", 4, ({ from, to, label }, path) => {
    if (!date2(from, year) || !date2(to, year) || from.slice(0, 4) !== to.slice(0, 4) || from > to)
      return drop(path, "expected an ISO date range within the year");
    if (value.eras.some((era) => from <= era.to && to >= era.from)) return drop(path, "overlapping era");
    const names = tier2(label, path + ".label", 48);
    if (names) add(value.eras, { from, to, label: names }, path);
  });
  value.eras.sort((a, b) => a.from.localeCompare(b.from));
  items("rapidFire", 6, ({ stat: stat3, line: line2 }, path) => {
    if (typeof stat3 !== "string" || !statKeys.includes(stat3)) return drop(path + ".stat", "unknown stat key");
    const lines2 = tier2(line2, path + ".line", 140, stat3);
    if (lines2) add(value.rapidFire, { stat: stat3, line: lines2 }, path);
  });
  const title = data.title;
  if (record(title)) {
    const name4 = line(title.text, "title.text", 40);
    const why = tier2(title.why, "title.why");
    if (name4 && why) {
      value.title = { text: name4, why };
      if (title.emoji !== void 0) {
        if (typeof title.emoji === "string" && emojiPattern.test(title.emoji)) value.title.emoji = title.emoji;
        else drop("title.emoji", "expected a single emoji");
      }
    }
  } else if (title !== void 0) drop("title", "expected object");
  for (const key2 of ["growth", "bigOne"]) {
    if (data[key2] === void 0) continue;
    const lines2 = tier2(data[key2], key2);
    if (lines2) value[key2] = lines2;
  }
  return { value, dropped, totals };
}
function applyEnrichment(stats2, e, guard, dropped = [], paths, onMatch) {
  const values = statValues(stats2);
  const context = guardContext(stats2, e, guard.extraTerms);
  context.projectLabels.push(...guard.projectLabels);
  function available(input, path) {
    if ([...input.matchAll(/\{([^{}]+)\}/g)].some((m) => !values.get(m[1]))) {
      dropped.push({ path, reason: "stat not available" });
      return false;
    }
    return true;
  }
  function safe(input, path, fallback) {
    if (!available(input, path)) return fallback;
    const report = (term) => onMatch?.(path, term);
    let result2 = guardPublic(input, context, report);
    if (result2.ok && input.includes("{")) result2 = guardPublic(interpolate(input, values), context, report);
    if (result2.ok) return input;
    dropped.push({ path, reason: result2.reason });
    return fallback;
  }
  function tier2(input, path, fallback) {
    return {
      public: safe(input.public, path + ".public", fallback),
      reveal: available(input.reveal, path + ".reveal") ? input.reveal : ""
    };
  }
  const topics = e.topics.map((topic, i2) => {
    const path = (paths?.get(topic) ?? `topics[${i2}]`) + ".category";
    const word = matchingWord(topic.category, sensitiveWords);
    if (word) {
      onMatch?.(path, word);
      dropped.push({ path, reason: "sensitive category" });
      return { ...topic, category: "Personal" };
    }
    return { ...topic, category: safe(topic.category, path, copy.category) };
  });
  const year = stats2.biggestDay.date.slice(0, 4);
  const eras = [];
  e.eras.forEach((era, i2) => {
    const path = paths?.get(era) ?? `eras[${i2}]`;
    if (year && !era.from.startsWith(year + "-")) {
      dropped.push({ path, reason: "outside the stats year" });
      return;
    }
    eras.push({ ...era, label: tier2(era.label, path + ".label", copy.era(eras.length)) });
  });
  if (eras.length) {
    eras[0].from = eras[0].from.slice(0, 4) + "-01-01";
    const last = eras[eras.length - 1];
    last.to = last.to.slice(0, 4) + "-12-31";
    for (let i2 = 1; i2 < eras.length; i2++) {
      const previous = eras[i2 - 1];
      const until = Date.parse(eras[i2].from) - 864e5;
      if (until - Date.parse(previous.to) <= 7 * 864e5)
        previous.to = new Date(until).toISOString().slice(0, 10);
    }
  }
  const rapidFire = [];
  const seen = /* @__PURE__ */ new Set();
  e.rapidFire.forEach((fact, i2) => {
    const path = paths?.get(fact) ?? `rapidFire[${i2}]`;
    const key2 = canonicalStat(fact.stat);
    if (!values.get(key2) || seen.has(key2)) {
      dropped.push({ path: path + ".stat", reason: seen.has(key2) ? "duplicate stat" : "stat not available" });
      onMatch?.(path + ".stat", fact.stat);
      return;
    }
    seen.add(key2);
    rapidFire.push({ stat: fact.stat, line: tier2(fact.line, path + ".line", "") });
  });
  const result = { schemaVersion: 1, topics, eras, rapidFire };
  if (e.title) {
    result.title = {
      text: safe(e.title.text, "title.text", fallbackTitle(stats2)),
      why: tier2(e.title.why, "title.why", "")
    };
    if (e.title.emoji) result.title.emoji = safe(e.title.emoji, "title.emoji", copy.emoji);
  }
  if (e.growth) result.growth = tier2(e.growth, "growth", "");
  if (e.bigOne) result.bigOne = tier2(e.bigOne, "bigOne", "");
  return result;
}

// src/core/sources/claude-code.ts
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

// src/core/project-label.ts
import { resolve, win32 } from "node:path";
function projectLabel(cwd, home, seen) {
  const path = resolve(cwd);
  const known = seen.get(path);
  if (known) return known;
  const base = path === resolve(home) ? "home" : win32.basename(path) || "root";
  const used = new Set(seen.values());
  let label = base;
  for (let i2 = 2; used.has(label); i2++) label = base + "\xB7" + i2;
  seen.set(path, label);
  return label;
}

// src/core/time.ts
function localClock(timeZone) {
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  return (ts) => {
    const { year, month, day, hour: hour2, minute } = Object.fromEntries(
      format.formatToParts(ts).map((part) => [part.type, part.value])
    );
    return { date: `${year}-${month}-${day}`, hour: Number(hour2), minute: Number(minute) };
  };
}
function calendar(year) {
  const dates = [];
  for (let ts = Date.UTC(year, 0); ts < Date.UTC(year + 1, 0); ts += 864e5)
    dates.push(new Date(ts).toISOString().slice(0, 10));
  return dates;
}

// src/core/sources/jsonl.ts
import { createReadStream } from "node:fs";
async function* lines(path) {
  let pending = "";
  for await (const chunk of createReadStream(path, { encoding: "utf8" })) {
    let start = 0;
    for (let end = chunk.indexOf("\n"); end !== -1; end = chunk.indexOf("\n", start)) {
      yield pending + chunk.slice(start, end);
      pending = "";
      start = end + 1;
    }
    pending += chunk.slice(start);
  }
  if (pending) yield pending;
}
async function* readJsonl(path, onBad) {
  let lineNo = 0;
  for await (const line of lines(path)) {
    lineNo++;
    const text2 = line.endsWith("\r") ? line.slice(0, -1) : line;
    if (!text2.trim()) continue;
    let record4;
    try {
      record4 = JSON.parse(text2);
    } catch {
      onBad(lineNo);
      continue;
    }
    yield record4;
  }
}

// src/core/sources/claude-code.ts
var source = "claude-code";
var isRow = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var count = (v) => typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : 0;
var name = (v) => typeof v === "string" && v.length ? v : void 0;
function unreadable(error, warn) {
  if (!isRow(error) || error.code !== "ELOOP" && error.code !== "EACCES") throw error;
  warn("Skipped unreadable Claude Code source");
}
async function* transcripts(dir, warn) {
  const entries = await readdir(dir, { withFileTypes: true }).catch((error) => {
    unreadable(error, warn);
    return [];
  });
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* transcripts(path, warn);
    else if (entry.name.endsWith(".jsonl") && (entry.isFile() || await isSource(path, warn))) yield path;
  }
}
async function isSource(path, warn, directory = false) {
  try {
    const info = await stat(path);
    return directory ? info.isDirectory() : info.isFile();
  } catch (error) {
    if (isRow(error) && error.code === "ENOENT") return false;
    unreadable(error, warn);
    return false;
  }
}
async function* records(dir, warn) {
  async function* rows(path, kind) {
    try {
      yield* readJsonl(path, (n) => warn("Invalid Claude Code " + kind + " line " + n));
    } catch (error) {
      unreadable(error, warn);
    }
  }
  const projects = join(dir, "projects");
  const history = join(dir, "history.jsonl");
  if (await isSource(projects, warn, true)) {
    for await (const path of transcripts(projects, warn)) {
      for await (const row of rows(path, "transcript")) {
        if (isRow(row) && (row.type === "user" || row.type === "assistant"))
          yield { row, history: false, cwd: name(row.cwd) };
      }
    }
  }
  if (await isSource(history, warn)) {
    for await (const row of rows(history, "history")) {
      if (isRow(row) && typeof row.display === "string")
        yield { row, history: true, cwd: name(row.project) };
    }
  }
}
async function claudeCodeCwds(claudeDir) {
  const paths = /* @__PURE__ */ new Set();
  for await (const { cwd } of records(claudeDir, () => {
  })) if (cwd) paths.add(cwd);
  return [...paths];
}
function userText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  const parts = [];
  for (const item of content) {
    if (!isRow(item)) continue;
    if (item.type === "tool_result") return "";
    if (item.type === "text" && typeof item.text === "string") parts.push(item.text);
  }
  return parts.join("\n");
}
function* assistantEvents(base, message, messages3, tools) {
  const messageKey = name(message.id);
  if (messageKey && !messages3.has(messageKey)) {
    messages3.add(messageKey);
    const usage3 = message.usage;
    const tokens2 = isRow(usage3) ? {
      input: count(usage3.input_tokens),
      output: count(usage3.output_tokens),
      cacheWrite: count(usage3.cache_creation_input_tokens),
      cacheRead: count(usage3.cache_read_input_tokens)
    } : void 0;
    yield { ...base, kind: "assistant", messageKey, model: name(message.model), tokens: tokens2 };
  }
  if (!Array.isArray(message.content)) return;
  for (const item of message.content) {
    if (!isRow(item) || item.type !== "tool_use") continue;
    const id = name(item.id);
    if (!id || tools.has(id)) continue;
    tools.add(id);
    yield { ...base, kind: "tool", tool: name(item.name) ?? "other" };
  }
}
function splitTokens(total, usage3) {
  const model = isRow(usage3) ? usage3 : {};
  const inputWeight = count(model.inputTokens);
  const sum = inputWeight + count(model.outputTokens);
  if (!sum) return { input: total, output: 0, cacheWrite: 0, cacheRead: 0 };
  const input = Math.round(total * inputWeight / sum);
  return {
    input,
    output: total - input,
    cacheWrite: Math.round(total * count(model.cacheCreationInputTokens) / sum),
    cacheRead: Math.round(total * count(model.cacheReadInputTokens) / sum)
  };
}
async function* cacheEvents(dir, opts, transcriptDates, covered) {
  const path = join(dir, "stats-cache.json");
  if (!await isSource(path, opts.onWarn)) return;
  let cache;
  try {
    cache = JSON.parse(await readFile(path, "utf8"));
  } catch {
    opts.onWarn("Cannot read Claude Code stats-cache.json");
    return;
  }
  if (!isRow(cache)) return;
  const usage3 = isRow(cache.modelUsage) ? cache.modelUsage : {};
  const available = new Set(calendar(opts.year).filter((date4) => !transcriptDates.has(date4)));
  function* days(rows) {
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      if (!isRow(row) || typeof row.date !== "string" || !available.has(row.date)) continue;
      const ts = Date.parse(row.date + "T12:00:00");
      const base = { source, ts, sessionKey: "cache:" + row.date };
      yield { row, base, date: row.date };
    }
  }
  for (const { row, base, date: date4 } of days(cache.dailyModelTokens)) {
    if (!isRow(row.tokensByModel)) continue;
    for (const [model, amount] of Object.entries(row.tokensByModel)) {
      if (model === "<synthetic>") continue;
      const total = count(amount);
      if (!total) continue;
      covered.add(date4);
      yield { ...base, kind: "assistant", model, tokens: splitTokens(total, usage3[model]) };
    }
  }
  for (const { row, base, date: date4 } of days(cache.dailyActivity)) {
    const calls = count(row.toolCallCount);
    if (calls || count(row.sessionCount)) covered.add(date4);
    for (let i2 = 0; i2 < calls; i2++) yield { ...base, kind: "tool", tool: "other" };
  }
}
async function* claudeCodeEvents(claudeDir, opts) {
  const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const home = basename(claudeDir) === ".claude" ? dirname(claudeDir) : homedir();
  const transcriptSessions = /* @__PURE__ */ new Set();
  const messages3 = /* @__PURE__ */ new Set();
  const tools = /* @__PURE__ */ new Set();
  const covered = /* @__PURE__ */ new Set();
  const transcriptDates = /* @__PURE__ */ new Set();
  for await (const { row, history, cwd } of records(claudeDir, opts.onWarn)) {
    const id = name(row.sessionId);
    if (!id || history && transcriptSessions.has(id)) continue;
    if (!history) transcriptSessions.add(id);
    if (typeof row.timestamp !== "string" && typeof row.timestamp !== "number") continue;
    const ts = typeof row.timestamp === "string" ? Date.parse(row.timestamp) : row.timestamp;
    if (new Date(ts).getFullYear() !== opts.year) continue;
    const { date: date4 } = clock(ts);
    const base = {
      source,
      ts,
      sessionKey: createHash("sha256").update(source + ":" + id).digest("hex").slice(0, 16),
      project: cwd ? projectLabel(cwd, home, opts.labels) : void 0
    };
    const message = !history && isRow(row.message) ? row.message : void 0;
    if (!history && row.type === "assistant") {
      if (!message || message.model === "<synthetic>") continue;
      let emitted = false;
      for (const event of assistantEvents(base, message, messages3, tools)) {
        emitted = true;
        yield event;
      }
      if (!emitted) continue;
    } else {
      if (!history) {
        if (row.isMeta === true || row.isSidechain === true || row.isCompactSummary === true) continue;
        const origin = isRow(row.origin) ? row.origin.kind : void 0;
        if (origin !== void 0 && origin !== "human") continue;
      }
      const text2 = userText(history ? row.display : message?.content);
      const start = text2.trimStart();
      if (!start || /^<(command-name|local-command-stdout|task-notification|command-message)>/.test(start)) continue;
      if (start.startsWith("[Request interrupted by user")) {
        if (history) continue;
        yield { ...base, kind: "interrupt" };
      } else {
        yield { ...base, kind: "prompt", ...history && { historyOnly: true }, phraseHits: countPhrases(text2), ...opts.includeText ? { text: text2 } : {} };
      }
    }
    covered.add(date4);
    if (!history) transcriptDates.add(date4);
  }
  yield* cacheEvents(claudeDir, opts, transcriptDates, covered);
  if (covered.size) {
    const sorted = [...covered].sort();
    const transcriptFrom = sorted.find((date4) => transcriptDates.has(date4));
    const to = sorted[sorted.length - 1];
    const transcriptTo = [...transcriptDates].sort().at(-1);
    opts.onCoverage({
      from: sorted[0],
      to,
      ...transcriptFrom && { transcriptFrom },
      ...transcriptTo && transcriptTo < to && { transcriptTo }
    });
  }
}

// src/core/sources/codex.ts
import { createHash as createHash2 } from "node:crypto";
import { open, readdir as readdir2 } from "node:fs/promises";
import { homedir as homedir2 } from "node:os";
import { basename as basename2, dirname as dirname2, join as join2 } from "node:path";
var source2 = "codex";
var interactiveClients = /* @__PURE__ */ new Set(["codex-tui", "codex_cli_rs", "codex_vscode"]);
var isRow2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var name2 = (v) => typeof v === "string" && v.length ? v : void 0;
var count2 = (v) => typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : 0;
async function* transcripts2(dir) {
  const entries = await readdir2(dir, { withFileTypes: true }).catch((error) => {
    if (isRow2(error) && error.code === "ENOENT") return [];
    throw error;
  });
  for (const entry of entries) {
    const path = join2(dir, entry.name);
    if (entry.isDirectory()) yield* transcripts2(path);
    else if (entry.isFile() && entry.name.endsWith(".jsonl")) yield path;
  }
}
async function mayReachYear(path, year) {
  const file = await open(path, "r");
  try {
    const { size } = await file.stat();
    const bytes3 = Buffer.alloc(Math.min(size, 8192));
    const { bytesRead } = await file.read(bytes3, 0, bytes3.length, size - bytes3.length);
    const line = bytes3.toString("utf8", 0, bytesRead).trimEnd().split("\n").at(-1);
    if (!line || bytesRead !== bytes3.length) return true;
    try {
      const row = JSON.parse(line);
      if (isRow2(row) && typeof row.timestamp === "string")
        return !(new Date(row.timestamp).getFullYear() < year);
    } catch {
    }
    return true;
  } finally {
    await file.close();
  }
}
async function* rollouts(dir, year) {
  const sessions = join2(dir, "sessions");
  const years = await readdir2(sessions).catch((error) => {
    if (isRow2(error) && error.code === "ENOENT") return [];
    throw error;
  });
  for (const folder of years.sort()) {
    if (!/^\d{4}$/.test(folder) || Number(folder) > year) continue;
    for await (const path of transcripts2(join2(sessions, folder)))
      if (Number(folder) === year || await mayReachYear(path, year)) yield path;
  }
}
async function codexCwds(codexDir, year = (/* @__PURE__ */ new Date()).getFullYear()) {
  const paths = /* @__PURE__ */ new Set();
  for await (const path of rollouts(codexDir, year)) {
    for await (const row of readJsonl(path, () => {
    })) {
      if (!isRow2(row) || row.type !== "session_meta" || !isRow2(row.payload)) break;
      const cwd = name2(row.payload.cwd);
      if (cwd) paths.add(cwd);
      break;
    }
  }
  return [...paths];
}
function userText2(payload) {
  if (payload.type === "user_message") return name2(payload.message);
  const item = payload.item;
  if (payload.type !== "item_completed" || !isRow2(item) || item.type !== "UserMessage") return;
  if (!Array.isArray(item.content)) return;
  const parts = [];
  for (const part of item.content)
    if (isRow2(part) && part.type === "text" && typeof part.text === "string") parts.push(part.text);
  return parts.join("\n");
}
var injected = /^(?:<(?:environment_context|user_instructions|subagent_notification|turn_aborted|skill)\b|# AGENTS\.md instructions\b|Another language model started to solve this problem\b)/i;
function usageDelta(info, key2, totals) {
  if (!isRow2(info) || !isRow2(info.total_token_usage)) return;
  const usage3 = info.total_token_usage;
  const input = count2(usage3.input_tokens);
  const cacheRead = Math.min(input, count2(usage3.cached_input_tokens));
  const total = { input: input - cacheRead, cacheRead, output: count2(usage3.output_tokens), cacheWrite: 0 };
  const prev = totals.get(key2);
  const delta = {
    input: total.input - (prev?.input ?? 0),
    cacheRead: total.cacheRead - (prev?.cacheRead ?? 0),
    output: total.output - (prev?.output ?? 0),
    cacheWrite: 0
  };
  totals.set(key2, total);
  if (delta.input < 0 || delta.cacheRead < 0 || delta.output < 0) return;
  if (!delta.input && !delta.cacheRead && !delta.output) return;
  return delta;
}
async function* fileEvents(path, home, opts, totals) {
  let sessionKey;
  let cwd;
  let model;
  let interactive = false;
  let userTurn = true;
  let spawned = false;
  let replaying = false;
  let reviewing = false;
  for await (const row of readJsonl(path, (n) => opts.onWarn("Invalid Codex transcript line " + n))) {
    if (!isRow2(row) || !isRow2(row.payload)) continue;
    const payload = row.payload;
    if (row.type === "session_meta") {
      const id = name2(payload.id);
      if (!id || sessionKey) continue;
      sessionKey = createHash2("sha256").update(source2 + ":" + id).digest("hex").slice(0, 16);
      cwd = name2(payload.cwd);
      interactive = interactiveClients.has(name2(payload.originator) ?? "") && payload.source !== "exec";
      spawned = "parent_thread_id" in payload || "agent_path" in payload || "subagent_history_start_ordinal" in payload;
      continue;
    }
    if (!sessionKey) continue;
    if (row.type === "event_msg" && payload.type === "task_started") {
      const attribution = payload.turn_attribution;
      const trigger = isRow2(attribution) ? attribution.turn_trigger : void 0;
      userTurn = trigger === void 0 || trigger === "user";
      replaying = spawned && !!name2(payload.root_turn_id) && payload.root_turn_id === payload.turn_id;
      continue;
    }
    if (replaying) continue;
    if (row.type === "turn_context") {
      model = name2(payload.model);
      continue;
    }
    if (row.type !== "event_msg" && row.type !== "response_item") continue;
    const event = row.type === "event_msg";
    if (event && (payload.type === "entered_review_mode" || payload.type === "exited_review_mode")) {
      reviewing = payload.type === "entered_review_mode";
      continue;
    }
    const tokens2 = event && payload.type === "token_count" ? usageDelta(payload.info, sessionKey, totals) : void 0;
    if (typeof row.timestamp !== "string") continue;
    const ts = Date.parse(row.timestamp);
    if (new Date(ts).getFullYear() !== opts.year) continue;
    let detail;
    if (tokens2) {
      detail = { kind: "assistant", model, tokens: tokens2 };
    } else if (!event && (payload.type === "function_call" || payload.type === "custom_tool_call")) {
      detail = { kind: "tool", tool: name2(payload.name) ?? "other" };
    } else if (!event && (payload.type === "web_search_call" || payload.type === "tool_search_call")) {
      detail = { kind: "tool", tool: payload.type === "web_search_call" ? "web_search" : "tool_search" };
    } else if (event && payload.type === "turn_aborted") {
      detail = { kind: "interrupt" };
    } else {
      if (!event || !interactive || !userTurn || spawned || reviewing) continue;
      const text2 = userText2(payload);
      if (!text2?.trim() || injected.test(text2.trimStart())) continue;
      detail = { kind: "prompt", phraseHits: countPhrases(text2), ...opts.includeText ? { text: text2 } : {} };
    }
    yield { source: source2, sessionKey, ts, project: cwd ? projectLabel(cwd, home, opts.labels) : void 0, ...detail };
  }
}
async function* codexEvents(codexDir, opts) {
  const home = basename2(codexDir) === ".codex" ? dirname2(codexDir) : homedir2();
  const totals = /* @__PURE__ */ new Map();
  let files = 0;
  let first = Infinity;
  let last = -Infinity;
  for await (const path of rollouts(codexDir, opts.year)) {
    for await (const event of fileEvents(path, home, opts, totals)) {
      first = Math.min(first, event.ts);
      last = Math.max(last, event.ts);
      yield event;
    }
    if (++files % 250 === 0) opts.onProgress?.(files);
  }
  if (first <= last) {
    const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const from = clock(first).date;
    opts.onCoverage({ from, to: clock(last).date, transcriptFrom: from });
  }
}

// src/core/topics.ts
function matcher(keywords) {
  const literals = keywords.map((word2) => word2.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[-\s]+/g, "[-\\s]+"));
  const word = String.raw`[\p{L}\p{M}\p{N}_]`;
  return new RegExp(`(?<!${word})(?:${literals.join("|")})(?:es|s)?(?!${word})`, "iu");
}
async function countTopics(e, events) {
  const topics = e.topics.map((topic) => ({ ...topic, count: 0 }));
  if (!topics.length) return { ...e, topics };
  const categories2 = /* @__PURE__ */ new Map();
  const counters = topics.map((topic) => ({ topic, pattern: matcher(topic.match), seen: /* @__PURE__ */ new Set() }));
  for await (const event of events) {
    if (event.kind !== "prompt") continue;
    for (const { topic, pattern, seen } of counters) {
      if (seen.has(event.sessionKey)) continue;
      if (!pattern.test(event.text ?? "") && !pattern.test(event.title ?? "")) continue;
      seen.add(event.sessionKey);
      topic.count++;
      const keys2 = categories2.get(topic.category) ?? /* @__PURE__ */ new Set();
      keys2.add(event.sessionKey);
      categories2.set(topic.category, keys2);
    }
  }
  const categoryCounts = Object.fromEntries([...categories2].map(([category, keys2]) => [category, keys2.size]));
  return { ...e, topics, categoryCounts };
}

// node_modules/.pnpm/@streamparser+json@0.0.26/node_modules/@streamparser/json/dist/mjs/utils/bufferedString.js
var NonBufferedString = class {
  constructor() {
    this.decoder = new TextDecoder("utf-8", { fatal: true });
    this.pending = [];
    this.string = "";
    this.byteLength = 0;
  }
  appendChar(char) {
    this.pending.push(String.fromCharCode(char));
    this.byteLength += 1;
  }
  appendBuf(buf, start = 0, end = buf.length) {
    this.pending.push(this.decoder.decode(buf.subarray(start, end)));
    this.byteLength += end - start;
  }
  appendCharCode(code) {
    this.pending.push(String.fromCharCode(code));
  }
  reset() {
    this.pending = [];
    this.string = "";
    this.byteLength = 0;
  }
  // Folds only the pieces appended since the last call into `string`, so
  // repeated calls (one per chunk when emitting partial tokens) stay linear
  // overall instead of re-joining the whole accumulated string every time.
  toString() {
    if (this.pending.length > 0) {
      this.string += this.pending.join("");
      this.pending = [];
    }
    return this.string;
  }
};
var BufferedString = class {
  /**
   * @param bufferSize The size, in bytes, of the buffer to accumulate into.
   */
  constructor(bufferSize) {
    this.decoder = new TextDecoder("utf-8", { fatal: true });
    this.bufferOffset = 0;
    this.string = "";
    this.byteLength = 0;
    this.buffer = new Uint8Array(bufferSize);
  }
  appendChar(char) {
    if (this.bufferOffset >= this.buffer.length)
      this.flushStringBuffer();
    this.buffer[this.bufferOffset++] = char;
    this.byteLength += 1;
  }
  appendBuf(buf, start = 0, end = buf.length) {
    const size = end - start;
    if (this.bufferOffset + size > this.buffer.length)
      this.flushStringBuffer();
    if (size > this.buffer.length) {
      this.string += this.decoder.decode(buf.subarray(start, end));
      this.byteLength += size;
      return;
    }
    this.buffer.set(buf.subarray(start, end), this.bufferOffset);
    this.bufferOffset += size;
    this.byteLength += size;
  }
  appendCharCode(code) {
    this.flushStringBuffer();
    this.string += String.fromCharCode(code);
  }
  flushStringBuffer() {
    this.string += this.decoder.decode(this.buffer.subarray(0, this.bufferOffset));
    this.bufferOffset = 0;
  }
  reset() {
    this.string = "";
    this.bufferOffset = 0;
    this.byteLength = 0;
  }
  toString() {
    this.flushStringBuffer();
    return this.string;
  }
};

// node_modules/.pnpm/@streamparser+json@0.0.26/node_modules/@streamparser/json/dist/mjs/utils/types/tokenType.js
var TokenType;
(function(TokenType2) {
  TokenType2[TokenType2["LEFT_BRACE"] = 0] = "LEFT_BRACE";
  TokenType2[TokenType2["RIGHT_BRACE"] = 1] = "RIGHT_BRACE";
  TokenType2[TokenType2["LEFT_BRACKET"] = 2] = "LEFT_BRACKET";
  TokenType2[TokenType2["RIGHT_BRACKET"] = 3] = "RIGHT_BRACKET";
  TokenType2[TokenType2["COLON"] = 4] = "COLON";
  TokenType2[TokenType2["COMMA"] = 5] = "COMMA";
  TokenType2[TokenType2["TRUE"] = 6] = "TRUE";
  TokenType2[TokenType2["FALSE"] = 7] = "FALSE";
  TokenType2[TokenType2["NULL"] = 8] = "NULL";
  TokenType2[TokenType2["STRING"] = 9] = "STRING";
  TokenType2[TokenType2["NUMBER"] = 10] = "NUMBER";
  TokenType2[TokenType2["SEPARATOR"] = 11] = "SEPARATOR";
})(TokenType || (TokenType = {}));
var tokenType_default = TokenType;

// node_modules/.pnpm/@streamparser+json@0.0.26/node_modules/@streamparser/json/dist/mjs/utils/utf-8.js
var charset;
(function(charset2) {
  charset2[charset2["BACKSPACE"] = 8] = "BACKSPACE";
  charset2[charset2["FORM_FEED"] = 12] = "FORM_FEED";
  charset2[charset2["NEWLINE"] = 10] = "NEWLINE";
  charset2[charset2["CARRIAGE_RETURN"] = 13] = "CARRIAGE_RETURN";
  charset2[charset2["TAB"] = 9] = "TAB";
  charset2[charset2["SPACE"] = 32] = "SPACE";
  charset2[charset2["EXCLAMATION_MARK"] = 33] = "EXCLAMATION_MARK";
  charset2[charset2["QUOTATION_MARK"] = 34] = "QUOTATION_MARK";
  charset2[charset2["NUMBER_SIGN"] = 35] = "NUMBER_SIGN";
  charset2[charset2["DOLLAR_SIGN"] = 36] = "DOLLAR_SIGN";
  charset2[charset2["PERCENT_SIGN"] = 37] = "PERCENT_SIGN";
  charset2[charset2["AMPERSAND"] = 38] = "AMPERSAND";
  charset2[charset2["APOSTROPHE"] = 39] = "APOSTROPHE";
  charset2[charset2["LEFT_PARENTHESIS"] = 40] = "LEFT_PARENTHESIS";
  charset2[charset2["RIGHT_PARENTHESIS"] = 41] = "RIGHT_PARENTHESIS";
  charset2[charset2["ASTERISK"] = 42] = "ASTERISK";
  charset2[charset2["PLUS_SIGN"] = 43] = "PLUS_SIGN";
  charset2[charset2["COMMA"] = 44] = "COMMA";
  charset2[charset2["HYPHEN_MINUS"] = 45] = "HYPHEN_MINUS";
  charset2[charset2["FULL_STOP"] = 46] = "FULL_STOP";
  charset2[charset2["SOLIDUS"] = 47] = "SOLIDUS";
  charset2[charset2["DIGIT_ZERO"] = 48] = "DIGIT_ZERO";
  charset2[charset2["DIGIT_ONE"] = 49] = "DIGIT_ONE";
  charset2[charset2["DIGIT_TWO"] = 50] = "DIGIT_TWO";
  charset2[charset2["DIGIT_THREE"] = 51] = "DIGIT_THREE";
  charset2[charset2["DIGIT_FOUR"] = 52] = "DIGIT_FOUR";
  charset2[charset2["DIGIT_FIVE"] = 53] = "DIGIT_FIVE";
  charset2[charset2["DIGIT_SIX"] = 54] = "DIGIT_SIX";
  charset2[charset2["DIGIT_SEVEN"] = 55] = "DIGIT_SEVEN";
  charset2[charset2["DIGIT_EIGHT"] = 56] = "DIGIT_EIGHT";
  charset2[charset2["DIGIT_NINE"] = 57] = "DIGIT_NINE";
  charset2[charset2["COLON"] = 58] = "COLON";
  charset2[charset2["SEMICOLON"] = 59] = "SEMICOLON";
  charset2[charset2["LESS_THAN_SIGN"] = 60] = "LESS_THAN_SIGN";
  charset2[charset2["EQUALS_SIGN"] = 61] = "EQUALS_SIGN";
  charset2[charset2["GREATER_THAN_SIGN"] = 62] = "GREATER_THAN_SIGN";
  charset2[charset2["QUESTION_MARK"] = 63] = "QUESTION_MARK";
  charset2[charset2["COMMERCIAL_AT"] = 64] = "COMMERCIAL_AT";
  charset2[charset2["LATIN_CAPITAL_LETTER_A"] = 65] = "LATIN_CAPITAL_LETTER_A";
  charset2[charset2["LATIN_CAPITAL_LETTER_B"] = 66] = "LATIN_CAPITAL_LETTER_B";
  charset2[charset2["LATIN_CAPITAL_LETTER_C"] = 67] = "LATIN_CAPITAL_LETTER_C";
  charset2[charset2["LATIN_CAPITAL_LETTER_D"] = 68] = "LATIN_CAPITAL_LETTER_D";
  charset2[charset2["LATIN_CAPITAL_LETTER_E"] = 69] = "LATIN_CAPITAL_LETTER_E";
  charset2[charset2["LATIN_CAPITAL_LETTER_F"] = 70] = "LATIN_CAPITAL_LETTER_F";
  charset2[charset2["LATIN_CAPITAL_LETTER_G"] = 71] = "LATIN_CAPITAL_LETTER_G";
  charset2[charset2["LATIN_CAPITAL_LETTER_H"] = 72] = "LATIN_CAPITAL_LETTER_H";
  charset2[charset2["LATIN_CAPITAL_LETTER_I"] = 73] = "LATIN_CAPITAL_LETTER_I";
  charset2[charset2["LATIN_CAPITAL_LETTER_J"] = 74] = "LATIN_CAPITAL_LETTER_J";
  charset2[charset2["LATIN_CAPITAL_LETTER_K"] = 75] = "LATIN_CAPITAL_LETTER_K";
  charset2[charset2["LATIN_CAPITAL_LETTER_L"] = 76] = "LATIN_CAPITAL_LETTER_L";
  charset2[charset2["LATIN_CAPITAL_LETTER_M"] = 77] = "LATIN_CAPITAL_LETTER_M";
  charset2[charset2["LATIN_CAPITAL_LETTER_N"] = 78] = "LATIN_CAPITAL_LETTER_N";
  charset2[charset2["LATIN_CAPITAL_LETTER_O"] = 79] = "LATIN_CAPITAL_LETTER_O";
  charset2[charset2["LATIN_CAPITAL_LETTER_P"] = 80] = "LATIN_CAPITAL_LETTER_P";
  charset2[charset2["LATIN_CAPITAL_LETTER_Q"] = 81] = "LATIN_CAPITAL_LETTER_Q";
  charset2[charset2["LATIN_CAPITAL_LETTER_R"] = 82] = "LATIN_CAPITAL_LETTER_R";
  charset2[charset2["LATIN_CAPITAL_LETTER_S"] = 83] = "LATIN_CAPITAL_LETTER_S";
  charset2[charset2["LATIN_CAPITAL_LETTER_T"] = 84] = "LATIN_CAPITAL_LETTER_T";
  charset2[charset2["LATIN_CAPITAL_LETTER_U"] = 85] = "LATIN_CAPITAL_LETTER_U";
  charset2[charset2["LATIN_CAPITAL_LETTER_V"] = 86] = "LATIN_CAPITAL_LETTER_V";
  charset2[charset2["LATIN_CAPITAL_LETTER_W"] = 87] = "LATIN_CAPITAL_LETTER_W";
  charset2[charset2["LATIN_CAPITAL_LETTER_X"] = 88] = "LATIN_CAPITAL_LETTER_X";
  charset2[charset2["LATIN_CAPITAL_LETTER_Y"] = 89] = "LATIN_CAPITAL_LETTER_Y";
  charset2[charset2["LATIN_CAPITAL_LETTER_Z"] = 90] = "LATIN_CAPITAL_LETTER_Z";
  charset2[charset2["LEFT_SQUARE_BRACKET"] = 91] = "LEFT_SQUARE_BRACKET";
  charset2[charset2["REVERSE_SOLIDUS"] = 92] = "REVERSE_SOLIDUS";
  charset2[charset2["RIGHT_SQUARE_BRACKET"] = 93] = "RIGHT_SQUARE_BRACKET";
  charset2[charset2["CIRCUMFLEX_ACCENT"] = 94] = "CIRCUMFLEX_ACCENT";
  charset2[charset2["LOW_LINE"] = 95] = "LOW_LINE";
  charset2[charset2["GRAVE_ACCENT"] = 96] = "GRAVE_ACCENT";
  charset2[charset2["LATIN_SMALL_LETTER_A"] = 97] = "LATIN_SMALL_LETTER_A";
  charset2[charset2["LATIN_SMALL_LETTER_B"] = 98] = "LATIN_SMALL_LETTER_B";
  charset2[charset2["LATIN_SMALL_LETTER_C"] = 99] = "LATIN_SMALL_LETTER_C";
  charset2[charset2["LATIN_SMALL_LETTER_D"] = 100] = "LATIN_SMALL_LETTER_D";
  charset2[charset2["LATIN_SMALL_LETTER_E"] = 101] = "LATIN_SMALL_LETTER_E";
  charset2[charset2["LATIN_SMALL_LETTER_F"] = 102] = "LATIN_SMALL_LETTER_F";
  charset2[charset2["LATIN_SMALL_LETTER_G"] = 103] = "LATIN_SMALL_LETTER_G";
  charset2[charset2["LATIN_SMALL_LETTER_H"] = 104] = "LATIN_SMALL_LETTER_H";
  charset2[charset2["LATIN_SMALL_LETTER_I"] = 105] = "LATIN_SMALL_LETTER_I";
  charset2[charset2["LATIN_SMALL_LETTER_J"] = 106] = "LATIN_SMALL_LETTER_J";
  charset2[charset2["LATIN_SMALL_LETTER_K"] = 107] = "LATIN_SMALL_LETTER_K";
  charset2[charset2["LATIN_SMALL_LETTER_L"] = 108] = "LATIN_SMALL_LETTER_L";
  charset2[charset2["LATIN_SMALL_LETTER_M"] = 109] = "LATIN_SMALL_LETTER_M";
  charset2[charset2["LATIN_SMALL_LETTER_N"] = 110] = "LATIN_SMALL_LETTER_N";
  charset2[charset2["LATIN_SMALL_LETTER_O"] = 111] = "LATIN_SMALL_LETTER_O";
  charset2[charset2["LATIN_SMALL_LETTER_P"] = 112] = "LATIN_SMALL_LETTER_P";
  charset2[charset2["LATIN_SMALL_LETTER_Q"] = 113] = "LATIN_SMALL_LETTER_Q";
  charset2[charset2["LATIN_SMALL_LETTER_R"] = 114] = "LATIN_SMALL_LETTER_R";
  charset2[charset2["LATIN_SMALL_LETTER_S"] = 115] = "LATIN_SMALL_LETTER_S";
  charset2[charset2["LATIN_SMALL_LETTER_T"] = 116] = "LATIN_SMALL_LETTER_T";
  charset2[charset2["LATIN_SMALL_LETTER_U"] = 117] = "LATIN_SMALL_LETTER_U";
  charset2[charset2["LATIN_SMALL_LETTER_V"] = 118] = "LATIN_SMALL_LETTER_V";
  charset2[charset2["LATIN_SMALL_LETTER_W"] = 119] = "LATIN_SMALL_LETTER_W";
  charset2[charset2["LATIN_SMALL_LETTER_X"] = 120] = "LATIN_SMALL_LETTER_X";
  charset2[charset2["LATIN_SMALL_LETTER_Y"] = 121] = "LATIN_SMALL_LETTER_Y";
  charset2[charset2["LATIN_SMALL_LETTER_Z"] = 122] = "LATIN_SMALL_LETTER_Z";
  charset2[charset2["LEFT_CURLY_BRACKET"] = 123] = "LEFT_CURLY_BRACKET";
  charset2[charset2["VERTICAL_LINE"] = 124] = "VERTICAL_LINE";
  charset2[charset2["RIGHT_CURLY_BRACKET"] = 125] = "RIGHT_CURLY_BRACKET";
  charset2[charset2["TILDE"] = 126] = "TILDE";
})(charset || (charset = {}));
var escapedSequences = {
  [
    34
    /* charset.QUOTATION_MARK */
  ]: 34,
  [
    92
    /* charset.REVERSE_SOLIDUS */
  ]: 92,
  [
    47
    /* charset.SOLIDUS */
  ]: 47,
  [
    98
    /* charset.LATIN_SMALL_LETTER_B */
  ]: 8,
  [
    102
    /* charset.LATIN_SMALL_LETTER_F */
  ]: 12,
  [
    110
    /* charset.LATIN_SMALL_LETTER_N */
  ]: 10,
  [
    114
    /* charset.LATIN_SMALL_LETTER_R */
  ]: 13,
  [
    116
    /* charset.LATIN_SMALL_LETTER_T */
  ]: 9
};

// node_modules/.pnpm/@streamparser+json@0.0.26/node_modules/@streamparser/json/dist/mjs/tokenizer.js
var TokenizerStates;
(function(TokenizerStates2) {
  TokenizerStates2[TokenizerStates2["START"] = 0] = "START";
  TokenizerStates2[TokenizerStates2["ENDED"] = 1] = "ENDED";
  TokenizerStates2[TokenizerStates2["ERROR"] = 2] = "ERROR";
  TokenizerStates2[TokenizerStates2["TRUE1"] = 3] = "TRUE1";
  TokenizerStates2[TokenizerStates2["TRUE2"] = 4] = "TRUE2";
  TokenizerStates2[TokenizerStates2["TRUE3"] = 5] = "TRUE3";
  TokenizerStates2[TokenizerStates2["FALSE1"] = 6] = "FALSE1";
  TokenizerStates2[TokenizerStates2["FALSE2"] = 7] = "FALSE2";
  TokenizerStates2[TokenizerStates2["FALSE3"] = 8] = "FALSE3";
  TokenizerStates2[TokenizerStates2["FALSE4"] = 9] = "FALSE4";
  TokenizerStates2[TokenizerStates2["NULL1"] = 10] = "NULL1";
  TokenizerStates2[TokenizerStates2["NULL2"] = 11] = "NULL2";
  TokenizerStates2[TokenizerStates2["NULL3"] = 12] = "NULL3";
  TokenizerStates2[TokenizerStates2["STRING_DEFAULT"] = 13] = "STRING_DEFAULT";
  TokenizerStates2[TokenizerStates2["STRING_AFTER_BACKSLASH"] = 14] = "STRING_AFTER_BACKSLASH";
  TokenizerStates2[TokenizerStates2["STRING_UNICODE_DIGIT_1"] = 15] = "STRING_UNICODE_DIGIT_1";
  TokenizerStates2[TokenizerStates2["STRING_UNICODE_DIGIT_2"] = 16] = "STRING_UNICODE_DIGIT_2";
  TokenizerStates2[TokenizerStates2["STRING_UNICODE_DIGIT_3"] = 17] = "STRING_UNICODE_DIGIT_3";
  TokenizerStates2[TokenizerStates2["STRING_UNICODE_DIGIT_4"] = 18] = "STRING_UNICODE_DIGIT_4";
  TokenizerStates2[TokenizerStates2["STRING_INCOMPLETE_CHAR"] = 19] = "STRING_INCOMPLETE_CHAR";
  TokenizerStates2[TokenizerStates2["NUMBER_AFTER_INITIAL_MINUS"] = 20] = "NUMBER_AFTER_INITIAL_MINUS";
  TokenizerStates2[TokenizerStates2["NUMBER_AFTER_INITIAL_ZERO"] = 21] = "NUMBER_AFTER_INITIAL_ZERO";
  TokenizerStates2[TokenizerStates2["NUMBER_AFTER_INITIAL_NON_ZERO"] = 22] = "NUMBER_AFTER_INITIAL_NON_ZERO";
  TokenizerStates2[TokenizerStates2["NUMBER_AFTER_FULL_STOP"] = 23] = "NUMBER_AFTER_FULL_STOP";
  TokenizerStates2[TokenizerStates2["NUMBER_AFTER_DECIMAL"] = 24] = "NUMBER_AFTER_DECIMAL";
  TokenizerStates2[TokenizerStates2["NUMBER_AFTER_E"] = 25] = "NUMBER_AFTER_E";
  TokenizerStates2[TokenizerStates2["NUMBER_AFTER_E_AND_SIGN"] = 26] = "NUMBER_AFTER_E_AND_SIGN";
  TokenizerStates2[TokenizerStates2["NUMBER_AFTER_E_AND_DIGIT"] = 27] = "NUMBER_AFTER_E_AND_DIGIT";
  TokenizerStates2[TokenizerStates2["SEPARATOR"] = 28] = "SEPARATOR";
  TokenizerStates2[TokenizerStates2["BOM_OR_START"] = 29] = "BOM_OR_START";
  TokenizerStates2[TokenizerStates2["BOM"] = 30] = "BOM";
})(TokenizerStates || (TokenizerStates = {}));
function TokenizerStateToString(tokenizerState) {
  return [
    "START",
    "ENDED",
    "ERROR",
    "TRUE1",
    "TRUE2",
    "TRUE3",
    "FALSE1",
    "FALSE2",
    "FALSE3",
    "FALSE4",
    "NULL1",
    "NULL2",
    "NULL3",
    "STRING_DEFAULT",
    "STRING_AFTER_BACKSLASH",
    "STRING_UNICODE_DIGIT_1",
    "STRING_UNICODE_DIGIT_2",
    "STRING_UNICODE_DIGIT_3",
    "STRING_UNICODE_DIGIT_4",
    "STRING_INCOMPLETE_CHAR",
    "NUMBER_AFTER_INITIAL_MINUS",
    "NUMBER_AFTER_INITIAL_ZERO",
    "NUMBER_AFTER_INITIAL_NON_ZERO",
    "NUMBER_AFTER_FULL_STOP",
    "NUMBER_AFTER_DECIMAL",
    "NUMBER_AFTER_E",
    "NUMBER_AFTER_E_AND_SIGN",
    "NUMBER_AFTER_E_AND_DIGIT",
    "SEPARATOR",
    "BOM_OR_START",
    "BOM"
  ][tokenizerState];
}
var defaultOpts = {
  stringBufferSize: 0,
  numberBufferSize: 0,
  separator: void 0,
  emitPartialTokens: false
};
var TokenizerError = class _TokenizerError extends Error {
  /**
   * @param message What went wrong.
   */
  constructor(message) {
    super(message);
    Object.setPrototypeOf(this, _TokenizerError.prototype);
  }
};
function validateBufferSize(name4, size) {
  if (size === void 0)
    return;
  if (!Number.isInteger(size) || size < 0) {
    throw new TokenizerError(`Invalid "${name4}": ${size}. Expected a non-negative integer.`);
  }
}
function utf8SequenceLength(leadByte) {
  if (leadByte >= 194 && leadByte <= 223)
    return 2;
  if (leadByte <= 239)
    return 3;
  return 4;
}
function multiByteRunEnd(buffer, start) {
  let j = start;
  while (j < buffer.length && buffer[j] >= 128) {
    const seqLength = utf8SequenceLength(buffer[j]);
    if (j + seqLength > buffer.length)
      break;
    j += seqLength;
  }
  return j;
}
var Tokenizer = class {
  /**
   * @param opts How to tokenize. See {@linkcode TokenizerOptions}.
   */
  constructor(opts) {
    this.state = 29;
    this.bomIndex = 0;
    this.separatorIndex = 0;
    this.escapedCharsByteLength = 0;
    this.bytes_remaining = 0;
    this.bytes_in_sequence = 0;
    this.char_split_buffer = new Uint8Array(4);
    this.encoder = new TextEncoder();
    this.offset = -1;
    this.streamByteLength = 0;
    opts = Object.assign(Object.assign({}, defaultOpts), opts);
    validateBufferSize("stringBufferSize", opts.stringBufferSize);
    validateBufferSize("numberBufferSize", opts.numberBufferSize);
    this.emitPartialTokens = opts.emitPartialTokens === true;
    this.bufferedString = opts.stringBufferSize && opts.stringBufferSize > 4 ? new BufferedString(opts.stringBufferSize) : new NonBufferedString();
    this.bufferedNumber = opts.numberBufferSize && opts.numberBufferSize > 0 ? new BufferedString(opts.numberBufferSize) : new NonBufferedString();
    this.separator = opts.separator;
    this.separatorBytes = opts.separator ? this.encoder.encode(opts.separator) : void 0;
  }
  /** Whether the tokenizer is ended, and thus no longer accepting data. */
  get isEnded() {
    return this.state === 1;
  }
  // Appends the code unit decoded from one \uXXXX escape, matching
  // JSON.parse's handling of surrogates: a valid high/low surrogate pair
  // combines into one character; an unpaired high or low surrogate is kept
  // as a raw UTF-16 code unit rather than replaced or dropped (JS strings
  // are free to contain lone surrogates; only encoding them as UTF-8 bytes
  // is lossy, which is why appendCharCode -- not the encoder -- is used for
  // them).
  appendUnicodeCodeUnit(intVal) {
    if (this.highSurrogate !== void 0) {
      if (intVal >= 56320 && intVal <= 57343) {
        const unicodeString2 = String.fromCharCode(this.highSurrogate, intVal);
        const unicodeBuffer2 = this.encoder.encode(unicodeString2);
        this.bufferedString.appendBuf(unicodeBuffer2);
        this.escapedCharsByteLength += 6 - unicodeBuffer2.byteLength;
        this.highSurrogate = void 0;
        return;
      }
      this.flushPendingHighSurrogate();
    }
    if (intVal >= 55296 && intVal <= 56319) {
      this.highSurrogate = intVal;
      this.escapedCharsByteLength += 6;
      return;
    }
    if (intVal >= 56320 && intVal <= 57343) {
      this.bufferedString.appendCharCode(intVal);
      this.escapedCharsByteLength += 6;
      return;
    }
    const unicodeString = String.fromCharCode(intVal);
    const unicodeBuffer = this.encoder.encode(unicodeString);
    this.bufferedString.appendBuf(unicodeBuffer);
    this.escapedCharsByteLength += 6 - unicodeBuffer.byteLength;
  }
  flushPendingHighSurrogate() {
    if (this.highSurrogate !== void 0) {
      this.bufferedString.appendCharCode(this.highSurrogate);
      this.highSurrogate = void 0;
    }
  }
  // Stash the leading bytes of a multi-byte character split across the chunk
  // boundary; STRING_INCOMPLETE_CHAR completes it from the next chunk.
  startIncompleteChar(buffer, start) {
    this.bytes_in_sequence = utf8SequenceLength(buffer[start]);
    this.bytes_remaining = start + this.bytes_in_sequence - buffer.length;
    this.char_split_buffer.set(buffer.subarray(start));
    this.state = 19;
  }
  /**
   * Pushes the next chunk of the JSON stream into the tokenizer.
   *
   * Tokenizing happens synchronously, so every token in `input` is emitted
   * through {@linkcode Tokenizer.onToken} before this returns. A chunk may end
   * anywhere, including in the middle of a multi-byte character; the rest of it
   * is picked up from the next chunk.
   *
   * @param input The chunk to tokenize: a string, a `TypedArray`, or any
   * iterable of utf-8 byte values.
   * @throws {TokenizerError} If the data is not valid JSON and no
   * {@linkcode Tokenizer.onError} callback has been set.
   */
  write(input) {
    try {
      let buffer;
      if (input instanceof Uint8Array) {
        buffer = input;
      } else if (typeof input === "string") {
        if (this.pendingStringSurrogate !== void 0) {
          input = this.pendingStringSurrogate + input;
          this.pendingStringSurrogate = void 0;
        }
        const lastCharCode = input.charCodeAt(input.length - 1);
        if (lastCharCode >= 55296 && lastCharCode <= 56319) {
          this.pendingStringSurrogate = input[input.length - 1];
          input = input.slice(0, -1);
        }
        buffer = this.encoder.encode(input);
      } else if (ArrayBuffer.isView(input)) {
        buffer = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
      } else if (input !== null && typeof input === "object" && typeof input[Symbol.iterator] === "function") {
        buffer = Uint8Array.from(input);
      } else {
        throw new TypeError("Unexpected type. The `write` function only accepts Iterables (e.g. Arrays, Sets, Generators), TypedArrays and Strings.");
      }
      for (let i2 = 0; i2 < buffer.length; i2 += 1) {
        const n = buffer[i2];
        switch (this.state) {
          // @ts-expect-error fall through case
          case 29:
            if (n === 239) {
              this.bom = [239, 187, 191];
              this.bomIndex += 1;
              this.state = 30;
              continue;
            }
            if (input instanceof Uint16Array) {
              if (n === 254) {
                this.bom = [254, 255];
                this.bomIndex += 1;
                this.state = 30;
                continue;
              }
              if (n === 255) {
                this.bom = [255, 254];
                this.bomIndex += 1;
                this.state = 30;
                continue;
              }
            }
            if (input instanceof Uint32Array) {
              if (n === 0) {
                this.bom = [0, 0, 254, 255];
                this.bomIndex += 1;
                this.state = 30;
                continue;
              }
              if (n === 255) {
                this.bom = [255, 254, 0, 0];
                this.bomIndex += 1;
                this.state = 30;
                continue;
              }
            }
          case 0:
            this.offset += 1;
            if (this.separatorBytes && n === this.separatorBytes[0]) {
              if (this.separatorBytes.length === 1) {
                this.state = 0;
                this.onToken({
                  token: tokenType_default.SEPARATOR,
                  value: this.separator,
                  offset: this.offset + this.separatorBytes.length - 1
                });
                continue;
              }
              this.state = 28;
              continue;
            }
            if (n === 32 || n === 10 || n === 13 || n === 9) {
              continue;
            }
            if (n === 123) {
              this.onToken({
                token: tokenType_default.LEFT_BRACE,
                value: "{",
                offset: this.offset
              });
              continue;
            }
            if (n === 125) {
              this.onToken({
                token: tokenType_default.RIGHT_BRACE,
                value: "}",
                offset: this.offset
              });
              continue;
            }
            if (n === 91) {
              this.onToken({
                token: tokenType_default.LEFT_BRACKET,
                value: "[",
                offset: this.offset
              });
              continue;
            }
            if (n === 93) {
              this.onToken({
                token: tokenType_default.RIGHT_BRACKET,
                value: "]",
                offset: this.offset
              });
              continue;
            }
            if (n === 58) {
              this.onToken({
                token: tokenType_default.COLON,
                value: ":",
                offset: this.offset
              });
              continue;
            }
            if (n === 44) {
              this.onToken({
                token: tokenType_default.COMMA,
                value: ",",
                offset: this.offset
              });
              continue;
            }
            if (n === 116) {
              this.state = 3;
              continue;
            }
            if (n === 102) {
              this.state = 6;
              continue;
            }
            if (n === 110) {
              this.state = 10;
              continue;
            }
            if (n === 34) {
              this.bufferedString.reset();
              this.escapedCharsByteLength = 0;
              this.state = 13;
              continue;
            }
            if (n >= 49 && n <= 57) {
              this.bufferedNumber.reset();
              this.bufferedNumber.appendChar(n);
              this.state = 22;
              continue;
            }
            if (n === 48) {
              this.bufferedNumber.reset();
              this.bufferedNumber.appendChar(n);
              this.state = 21;
              continue;
            }
            if (n === 45) {
              this.bufferedNumber.reset();
              this.bufferedNumber.appendChar(n);
              this.state = 20;
              continue;
            }
            break;
          // STRING
          case 13:
            if (n === 34) {
              this.flushPendingHighSurrogate();
              const string = this.bufferedString.toString();
              this.state = 0;
              this.onToken({
                token: tokenType_default.STRING,
                value: string,
                offset: this.offset
              });
              this.offset += this.escapedCharsByteLength + this.bufferedString.byteLength + 1;
              continue;
            }
            if (n === 92) {
              this.state = 14;
              continue;
            }
            if (n >= 128) {
              this.flushPendingHighSurrogate();
              const runEnd = multiByteRunEnd(buffer, i2);
              if (runEnd > i2) {
                this.bufferedString.appendBuf(buffer, i2, runEnd);
                i2 = runEnd - 1;
              }
              if (runEnd < buffer.length && buffer[runEnd] >= 128) {
                this.startIncompleteChar(buffer, runEnd);
                i2 = buffer.length - 1;
              }
              continue;
            }
            if (n >= 32) {
              this.flushPendingHighSurrogate();
              let j = i2;
              while (j < buffer.length) {
                const b = buffer[j];
                if (b < 32 || b >= 128 || b === 34 || b === 92)
                  break;
                j += 1;
              }
              if (j - i2 >= 16) {
                this.bufferedString.appendBuf(buffer, i2, j);
              } else {
                for (let k = i2; k < j; k += 1)
                  this.bufferedString.appendChar(buffer[k]);
              }
              i2 = j - 1;
              continue;
            }
            break;
          case 19: {
            const available = Math.min(this.bytes_remaining, buffer.length - i2);
            this.char_split_buffer.set(buffer.subarray(i2, i2 + available), this.bytes_in_sequence - this.bytes_remaining);
            this.bytes_remaining -= available;
            if (this.bytes_remaining > 0) {
              i2 = buffer.length - 1;
              continue;
            }
            this.bufferedString.appendBuf(this.char_split_buffer, 0, this.bytes_in_sequence);
            i2 += available - 1;
            this.state = 13;
            continue;
          }
          case 14: {
            const controlChar = escapedSequences[n];
            if (controlChar) {
              this.flushPendingHighSurrogate();
              this.bufferedString.appendChar(controlChar);
              this.escapedCharsByteLength += 1;
              this.state = 13;
              continue;
            }
            if (n === 117) {
              this.unicode = "";
              this.state = 15;
              continue;
            }
            break;
          }
          case 15:
          case 16:
          case 17:
            if (n >= 48 && n <= 57 || n >= 65 && n <= 70 || n >= 97 && n <= 102) {
              this.unicode += String.fromCharCode(n);
              this.state += 1;
              continue;
            }
            break;
          case 18:
            if (n >= 48 && n <= 57 || n >= 65 && n <= 70 || n >= 97 && n <= 102) {
              const intVal = parseInt(this.unicode + String.fromCharCode(n), 16);
              this.appendUnicodeCodeUnit(intVal);
              this.state = 13;
              continue;
            }
            break;
          // Number
          case 20:
            if (n === 48) {
              this.bufferedNumber.appendChar(n);
              this.state = 21;
              continue;
            }
            if (n >= 49 && n <= 57) {
              this.bufferedNumber.appendChar(n);
              this.state = 22;
              continue;
            }
            break;
          case 21:
            if (n === 46) {
              this.bufferedNumber.appendChar(n);
              this.state = 23;
              continue;
            }
            if (n === 101 || n === 69) {
              this.bufferedNumber.appendChar(n);
              this.state = 25;
              continue;
            }
            i2 -= 1;
            this.state = 0;
            this.emitNumber();
            continue;
          case 22:
            if (n >= 48 && n <= 57) {
              this.bufferedNumber.appendChar(n);
              continue;
            }
            if (n === 46) {
              this.bufferedNumber.appendChar(n);
              this.state = 23;
              continue;
            }
            if (n === 101 || n === 69) {
              this.bufferedNumber.appendChar(n);
              this.state = 25;
              continue;
            }
            i2 -= 1;
            this.state = 0;
            this.emitNumber();
            continue;
          case 23:
            if (n >= 48 && n <= 57) {
              this.bufferedNumber.appendChar(n);
              this.state = 24;
              continue;
            }
            break;
          case 24:
            if (n >= 48 && n <= 57) {
              this.bufferedNumber.appendChar(n);
              continue;
            }
            if (n === 101 || n === 69) {
              this.bufferedNumber.appendChar(n);
              this.state = 25;
              continue;
            }
            i2 -= 1;
            this.state = 0;
            this.emitNumber();
            continue;
          // @ts-expect-error fall through case
          case 25:
            if (n === 43 || n === 45) {
              this.bufferedNumber.appendChar(n);
              this.state = 26;
              continue;
            }
          case 26:
            if (n >= 48 && n <= 57) {
              this.bufferedNumber.appendChar(n);
              this.state = 27;
              continue;
            }
            break;
          case 27:
            if (n >= 48 && n <= 57) {
              this.bufferedNumber.appendChar(n);
              continue;
            }
            i2 -= 1;
            this.state = 0;
            this.emitNumber();
            continue;
          // TRUE
          case 3:
            if (n === 114) {
              this.state = 4;
              continue;
            }
            break;
          case 4:
            if (n === 117) {
              this.state = 5;
              continue;
            }
            break;
          case 5:
            if (n === 101) {
              this.state = 0;
              this.onToken({
                token: tokenType_default.TRUE,
                value: true,
                offset: this.offset
              });
              this.offset += 3;
              continue;
            }
            break;
          // FALSE
          case 6:
            if (n === 97) {
              this.state = 7;
              continue;
            }
            break;
          case 7:
            if (n === 108) {
              this.state = 8;
              continue;
            }
            break;
          case 8:
            if (n === 115) {
              this.state = 9;
              continue;
            }
            break;
          case 9:
            if (n === 101) {
              this.state = 0;
              this.onToken({
                token: tokenType_default.FALSE,
                value: false,
                offset: this.offset
              });
              this.offset += 4;
              continue;
            }
            break;
          // NULL
          case 10:
            if (n === 117) {
              this.state = 11;
              continue;
            }
            break;
          case 11:
            if (n === 108) {
              this.state = 12;
              continue;
            }
            break;
          case 12:
            if (n === 108) {
              this.state = 0;
              this.onToken({
                token: tokenType_default.NULL,
                value: null,
                offset: this.offset
              });
              this.offset += 3;
              continue;
            }
            break;
          case 28:
            this.separatorIndex += 1;
            if (!this.separatorBytes || n !== this.separatorBytes[this.separatorIndex]) {
              break;
            }
            if (this.separatorIndex === this.separatorBytes.length - 1) {
              this.state = 0;
              this.onToken({
                token: tokenType_default.SEPARATOR,
                value: this.separator,
                offset: this.offset + this.separatorIndex
              });
              this.separatorIndex = 0;
            }
            continue;
          // BOM support
          case 30:
            if (n === this.bom[this.bomIndex]) {
              if (this.bomIndex === this.bom.length - 1) {
                this.state = 0;
                this.bom = void 0;
                this.bomIndex = 0;
                continue;
              }
              this.bomIndex += 1;
              continue;
            }
            break;
          case 1:
            if (n === 32 || n === 10 || n === 13 || n === 9) {
              continue;
            }
        }
        throw new TokenizerError(`Unexpected "${String.fromCharCode(n)}" at chunk position "${i2}" (absolute position "${this.streamByteLength + i2}") in state ${TokenizerStateToString(this.state)}`);
      }
      this.streamByteLength += buffer.length;
      if (this.emitPartialTokens) {
        switch (this.state) {
          case 3:
          case 4:
          case 5:
            this.onToken({
              token: tokenType_default.TRUE,
              value: true,
              offset: this.offset,
              partial: true
            });
            break;
          case 6:
          case 7:
          case 8:
          case 9:
            this.onToken({
              token: tokenType_default.FALSE,
              value: false,
              offset: this.offset,
              partial: true
            });
            break;
          case 10:
          case 11:
          case 12:
            this.onToken({
              token: tokenType_default.NULL,
              value: null,
              offset: this.offset,
              partial: true
            });
            break;
          case 13: {
            const string = this.bufferedString.toString();
            this.onToken({
              token: tokenType_default.STRING,
              value: string,
              offset: this.offset,
              partial: true
            });
            break;
          }
          case 21:
          case 22:
          case 24:
          case 27:
            try {
              this.onToken({
                token: tokenType_default.NUMBER,
                value: this.parseNumber(this.bufferedNumber.toString()),
                offset: this.offset,
                partial: true
              });
            } catch (_a2) {
            }
        }
      }
    } catch (err2) {
      this.error(err2);
    }
  }
  emitNumber() {
    this.onToken({
      token: tokenType_default.NUMBER,
      value: this.parseNumber(this.bufferedNumber.toString()),
      offset: this.offset
    });
    this.offset += this.bufferedNumber.byteLength - 1;
  }
  /**
   * Turns the characters of a JSON number into a JavaScript value.
   *
   * Equivalent to `Number(numberStr)`. Override it to handle numbers that a
   * JavaScript number can't represent, for example by keeping them as strings.
   *
   * @param numberStr The number, as it appeared in the JSON stream.
   * @returns The parsed number.
   */
  parseNumber(numberStr) {
    return Number(numberStr);
  }
  /**
   * Puts the tokenizer in an error state and reports `err` through
   * {@linkcode Tokenizer.onError}. The tokenizer can't be used afterwards.
   *
   * @param err What went wrong.
   */
  error(err2) {
    if (this.state !== 1) {
      this.state = 2;
    }
    this.onError(err2);
  }
  /**
   * Signals that the stream is over, flushing any number that was still being
   * tokenized and then ending the tokenizer, which can't be used afterwards.
   *
   * @throws {TokenizerError} If the stream ended in the middle of a token and no
   * {@linkcode Tokenizer.onError} callback has been set.
   */
  end() {
    switch (this.state) {
      case 21:
      case 22:
      case 24:
      case 27:
        this.state = 1;
        this.emitNumber();
        this.onEnd();
        break;
      case 29:
      case 0:
      case 2:
        this.state = 1;
        this.onEnd();
        break;
      default:
        this.error(new TokenizerError(`Tokenizer ended in the middle of a token (state: ${TokenizerStateToString(this.state)}). Either not all the data was received or the data was invalid.`));
    }
  }
  /**
   * Called with every token found in the stream. Override it to consume them;
   * by default it throws.
   *
   * @param parsedToken The token and where it was found.
   */
  // biome-ignore lint/correctness/noUnusedFunctionParameters: override point; the parameter is part of the public signature
  onToken(parsedToken) {
    throw new TokenizerError(`Can't emit tokens before the "onToken" callback has been set up.`);
  }
  /**
   * Called when the data can't be tokenized. Override it to handle errors
   * asynchronously; by default it throws, so the error surfaces out of the
   * {@linkcode Tokenizer.write} or {@linkcode Tokenizer.end} call that caused it.
   *
   * @param err What went wrong.
   */
  onError(err2) {
    throw err2;
  }
  /** Called once the tokenizer has ended. Override it to react to that; by default it does nothing. */
  onEnd() {
  }
};

// node_modules/.pnpm/@streamparser+json@0.0.26/node_modules/@streamparser/json/dist/mjs/tokenparser.js
var TokenParserState;
(function(TokenParserState2) {
  TokenParserState2[TokenParserState2["VALUE"] = 0] = "VALUE";
  TokenParserState2[TokenParserState2["KEY"] = 1] = "KEY";
  TokenParserState2[TokenParserState2["COLON"] = 2] = "COLON";
  TokenParserState2[TokenParserState2["COMMA"] = 3] = "COMMA";
  TokenParserState2[TokenParserState2["ENDED"] = 4] = "ENDED";
  TokenParserState2[TokenParserState2["ERROR"] = 5] = "ERROR";
  TokenParserState2[TokenParserState2["SEPARATOR"] = 6] = "SEPARATOR";
})(TokenParserState || (TokenParserState = {}));
function TokenParserStateToString(state) {
  return ["VALUE", "KEY", "COLON", "COMMA", "ENDED", "ERROR", "SEPARATOR"][state];
}
function setProperty(obj, key2, value) {
  if (key2 === "__proto__") {
    Object.defineProperty(obj, key2, {
      value,
      writable: true,
      enumerable: true,
      configurable: true
    });
    return;
  }
  obj[key2] = value;
}
var defaultOpts2 = {
  paths: void 0,
  keepStack: true,
  separator: void 0,
  emitPartialValues: false
};
var TokenParserError = class _TokenParserError extends Error {
  /**
   * @param message What went wrong.
   */
  constructor(message) {
    super(message);
    Object.setPrototypeOf(this, _TokenParserError.prototype);
  }
};
var TokenParser = class {
  /**
   * @param opts What to emit and how. See {@linkcode TokenParserOptions}.
   * @throws {TokenParserError} If any of the configured `paths` is not a valid selector.
   */
  constructor(opts) {
    this.state = 0;
    this.mode = void 0;
    this.key = void 0;
    this.value = void 0;
    this.stack = [];
    this.memberCount = 0;
    opts = Object.assign(Object.assign({}, defaultOpts2), opts);
    if (opts.paths) {
      const root = { children: /* @__PURE__ */ new Map(), terminal: false };
      let matchEverything = false;
      for (const path of opts.paths) {
        if (path === void 0 || path === "$*") {
          matchEverything = true;
          continue;
        }
        if (!path.startsWith("$"))
          throw new TokenParserError(`Invalid selector "${path}". Should start with "$".`);
        const segments = path.split(".").slice(1);
        if (segments.includes(""))
          throw new TokenParserError(`Invalid selector "${path}". ".." syntax not supported.`);
        let node = root;
        for (const segment of segments) {
          let child = node.children.get(segment);
          if (!child) {
            child = { children: /* @__PURE__ */ new Map(), terminal: false };
            node.children.set(segment, child);
          }
          node = child;
        }
        node.terminal = true;
      }
      if (!matchEverything)
        this.selectorTrie = root;
    }
    this.keepStack = opts.keepStack || false;
    this.separator = opts.separator;
    if (!opts.emitPartialValues) {
      this.emitPartial = () => {
      };
    }
  }
  shouldEmit() {
    if (!this.selectorTrie)
      return true;
    return this.matchesSelector(this.selectorTrie, 0);
  }
  // Depth-first walk of the selector trie down the current value's key path:
  //   [stack[1].key, ..., stack[n-1].key, this.key]   (n = stack.length)
  // A value matches iff some branch reaches a terminal node at the exact depth.
  // Recursion (rather than an explicit frontier) keeps the common single-path
  // walk allocation-free and short-circuits on the first match, like the old
  // rescan did, while collapsing its O(number of selectors) cost to O(depth).
  matchesSelector(node, level) {
    const keyCount = this.stack.length;
    if (level === keyCount)
      return node.terminal;
    const key2 = level < keyCount - 1 ? this.stack[level + 1].key : this.key;
    const wildcard = node.children.get("*");
    if (wildcard && this.matchesSelector(wildcard, level + 1))
      return true;
    const hasLiteralChild = node.children.size > (wildcard ? 1 : 0);
    if (hasLiteralChild) {
      const segment = key2 === null || key2 === void 0 ? void 0 : key2.toString();
      if (segment !== void 0) {
        const child = node.children.get(segment);
        if (child && this.matchesSelector(child, level + 1))
          return true;
      }
    }
    return false;
  }
  push() {
    this.stack.push({
      key: this.key,
      value: this.value,
      mode: this.mode,
      emit: this.shouldEmit(),
      memberCount: this.memberCount
    });
  }
  pop() {
    const value = this.value;
    let emit;
    ({
      key: this.key,
      value: this.value,
      mode: this.mode,
      emit,
      memberCount: this.memberCount
    } = this.stack.pop());
    this.state = this.mode !== void 0 ? 3 : 0;
    this.emit(value, emit);
  }
  emit(value, emit) {
    if (!this.keepStack && this.value && this.stack.every((item) => !item.emit)) {
      if (Array.isArray(this.value)) {
        this.value.length -= 1;
      } else {
        delete this.value[this.key];
      }
    }
    if (emit) {
      this.onValue({
        value,
        key: this.key,
        parent: this.value,
        stack: this.stack
      });
    }
    if (this.stack.length === 0) {
      if (this.separator) {
        this.state = 6;
      } else if (this.separator === void 0) {
        this.end();
      }
    }
  }
  emitPartial(value) {
    if (!this.shouldEmit())
      return;
    if (this.state === 1) {
      this.onValue({
        value: void 0,
        key: value,
        parent: this.value,
        stack: this.stack,
        partial: true
      });
      return;
    }
    this.onValue({
      value,
      key: this.key,
      parent: this.value,
      stack: this.stack,
      partial: true
    });
  }
  /** Whether the token parser is ended, and thus no longer accepting tokens. */
  get isEnded() {
    return this.state === 4;
  }
  /**
   * Pushes the next token into the parser.
   *
   * Parsing happens synchronously, so every value that the token completes is
   * emitted through {@linkcode TokenParser.onValue} before this returns.
   *
   * @param parsedTokenInfo The token to process, as emitted by a tokenizer.
   * @throws {TokenParserError} If the token can't appear at this point of the
   * JSON document and no {@linkcode TokenParser.onError} callback has been set.
   */
  write({ token: token2, value, partial }) {
    try {
      if (partial) {
        if (this.state !== 0 && this.state !== 1) {
          throw new TokenParserError(`Unexpected partial ${tokenType_default[token2]} (${JSON.stringify(value)}) in state ${TokenParserStateToString(this.state)}`);
        }
        this.emitPartial(value);
        return;
      }
      if (this.state === 0) {
        if (token2 === tokenType_default.STRING || token2 === tokenType_default.NUMBER || token2 === tokenType_default.TRUE || token2 === tokenType_default.FALSE || token2 === tokenType_default.NULL) {
          if (this.mode === 0) {
            setProperty(this.value, this.key, value);
            this.state = 3;
            this.memberCount++;
          } else if (this.mode === 1) {
            this.value.push(value);
            this.state = 3;
            this.memberCount++;
          }
          this.emit(value, this.shouldEmit());
          return;
        }
        if (token2 === tokenType_default.LEFT_BRACE) {
          this.memberCount++;
          this.push();
          if (this.mode === 0) {
            const val = {};
            setProperty(this.value, this.key, val);
            this.value = val;
          } else if (this.mode === 1) {
            const val = {};
            this.value.push(val);
            this.value = val;
          } else {
            this.value = {};
          }
          this.mode = 0;
          this.state = 1;
          this.key = void 0;
          this.memberCount = 0;
          this.emitPartial();
          return;
        }
        if (token2 === tokenType_default.LEFT_BRACKET) {
          this.memberCount++;
          this.push();
          if (this.mode === 0) {
            const val = [];
            setProperty(this.value, this.key, val);
            this.value = val;
          } else if (this.mode === 1) {
            const val = [];
            this.value.push(val);
            this.value = val;
          } else {
            this.value = [];
          }
          this.mode = 1;
          this.state = 0;
          this.key = 0;
          this.memberCount = 0;
          this.emitPartial();
          return;
        }
        if (this.mode === 1 && token2 === tokenType_default.RIGHT_BRACKET && this.memberCount === 0) {
          this.pop();
          return;
        }
      }
      if (this.state === 1) {
        if (token2 === tokenType_default.STRING) {
          this.key = value;
          this.state = 2;
          this.emitPartial();
          return;
        }
        if (token2 === tokenType_default.RIGHT_BRACE && this.memberCount === 0) {
          this.pop();
          return;
        }
      }
      if (this.state === 2) {
        if (token2 === tokenType_default.COLON) {
          this.state = 0;
          return;
        }
      }
      if (this.state === 3) {
        if (token2 === tokenType_default.COMMA) {
          if (this.mode === 1) {
            this.state = 0;
            this.key += 1;
            return;
          }
          if (this.mode === 0) {
            this.state = 1;
            return;
          }
        }
        if (token2 === tokenType_default.RIGHT_BRACE && this.mode === 0 || token2 === tokenType_default.RIGHT_BRACKET && this.mode === 1) {
          this.pop();
          return;
        }
      }
      if (this.state === 6) {
        if (token2 === tokenType_default.SEPARATOR && value === this.separator) {
          this.state = 0;
          return;
        }
      }
      if (token2 === tokenType_default.SEPARATOR && this.state !== 6 && Array.from(value).map((n) => n.charCodeAt(0)).every(
        (n) => n === 32 || n === 10 || n === 13 || n === 9
        /* charset.TAB */
      )) {
        return;
      }
      throw new TokenParserError(`Unexpected ${tokenType_default[token2]} (${JSON.stringify(value)}) in state ${TokenParserStateToString(this.state)}`);
    } catch (err2) {
      this.error(err2);
    }
  }
  /**
   * Puts the token parser in an error state and reports `err` through
   * {@linkcode TokenParser.onError}. The parser can't be used afterwards.
   *
   * @param err What went wrong.
   */
  error(err2) {
    if (this.state !== 4) {
      this.state = 5;
    }
    this.onError(err2);
  }
  /**
   * Signals that there are no more tokens, ending the token parser, which can't
   * be used afterwards.
   *
   * @throws {Error} If the JSON document was left half-parsed and no
   * {@linkcode TokenParser.onError} callback has been set.
   */
  end() {
    if (this.state !== 0 && this.state !== 6 || this.stack.length > 0) {
      this.error(new Error(`Parser ended in mid-parsing (state: ${TokenParserStateToString(this.state)}). Either not all the data was received or the data was invalid.`));
    } else {
      this.state = 4;
      this.onEnd();
    }
  }
  /**
   * Called with every value that matches the configured `paths`. Override it to
   * consume them; by default it throws.
   *
   * @param parsedElementInfo The value and where it was found. Its `parent` and
   * `stack` are live references into the parser's in-progress structures, so use
   * `cloneParsedElementInfo` to snapshot them if they need to outlive the call.
   */
  // biome-ignore lint/correctness/noUnusedFunctionParameters: override point; the parameter is part of the public signature
  onValue(parsedElementInfo) {
    throw new TokenParserError(`Can't emit data before the "onValue" callback has been set up.`);
  }
  /**
   * Called when the tokens don't add up to valid JSON. Override it to handle
   * errors asynchronously; by default it throws, so the error surfaces out of the
   * {@linkcode TokenParser.write} or {@linkcode TokenParser.end} call that caused it.
   *
   * @param err What went wrong.
   */
  onError(err2) {
    throw err2;
  }
  /** Called once the token parser has ended. Override it to react to that; by default it does nothing. */
  onEnd() {
  }
};

// node_modules/.pnpm/@streamparser+json@0.0.26/node_modules/@streamparser/json/dist/mjs/jsonparser.js
var JSONParser = class {
  /**
   * @param opts How to tokenize and what to emit. See {@linkcode JSONParserOptions}.
   */
  constructor(opts = {}) {
    this.tokenizer = new Tokenizer(opts);
    this.tokenParser = new TokenParser(opts);
    this.tokenizer.onToken = this.tokenParser.write.bind(this.tokenParser);
    this.tokenizer.onEnd = () => {
      if (!this.tokenParser.isEnded)
        this.tokenParser.end();
    };
    this.tokenParser.onError = this.tokenizer.error.bind(this.tokenizer);
    this.tokenParser.onEnd = () => {
      if (!this.tokenizer.isEnded)
        this.tokenizer.end();
    };
  }
  /** Whether the parser is ended, and thus no longer accepting data. */
  get isEnded() {
    return this.tokenizer.isEnded && this.tokenParser.isEnded;
  }
  /**
   * Pushes the next chunk of the JSON stream into the parser.
   *
   * Parsing happens synchronously, so every value that the chunk completes is
   * emitted through {@linkcode JSONParser.onValue} before this returns.
   *
   * @param input The chunk to parse: a string, a `TypedArray`, or any iterable
   * of utf-8 byte values.
   * @throws {Error} If the data is not valid JSON and no
   * {@linkcode JSONParser.onError} callback has been set.
   */
  write(input) {
    this.tokenizer.write(input);
  }
  /**
   * Signals that the stream is over, ending the parser, which can't be used
   * afterwards.
   *
   * @throws {Error} If the JSON document was left half-parsed and no
   * {@linkcode JSONParser.onError} callback has been set.
   */
  end() {
    this.tokenizer.end();
  }
  /** Sets the callback to be called with every token found in the stream. */
  set onToken(cb) {
    this.tokenizer.onToken = (parsedToken) => {
      cb(parsedToken);
      this.tokenParser.write(parsedToken);
    };
  }
  /** Sets the callback to be called with every value that matches the configured `paths`. */
  set onValue(cb) {
    this.tokenParser.onValue = cb;
  }
  /**
   * Sets the callback to be called when the data can't be parsed. Without one,
   * errors are thrown out of the {@linkcode JSONParser.write} or
   * {@linkcode JSONParser.end} call that caused them.
   */
  set onError(cb) {
    this.tokenizer.onError = cb;
  }
  /** Sets the callback to be called once the parser has ended. */
  set onEnd(cb) {
    this.tokenParser.onEnd = () => {
      if (!this.tokenizer.isEnded)
        this.tokenizer.end();
      cb.call(this.tokenParser);
    };
  }
};

// node_modules/.pnpm/@streamparser+json@0.0.26/node_modules/@streamparser/json/dist/mjs/utils/types/stackElement.js
var TokenParserMode;
(function(TokenParserMode2) {
  TokenParserMode2[TokenParserMode2["OBJECT"] = 0] = "OBJECT";
  TokenParserMode2[TokenParserMode2["ARRAY"] = 1] = "ARRAY";
})(TokenParserMode || (TokenParserMode = {}));

// node_modules/.pnpm/fflate@0.8.4/node_modules/fflate/esm/index.mjs
import { createRequire } from "module";
var require2 = createRequire("/");
var _a;
var Worker;
var isMarkedAsUntransferable;
try {
  _a = require2("worker_threads"), Worker = _a.Worker, isMarkedAsUntransferable = _a.isMarkedAsUntransferable;
} catch (e) {
}
var u8 = Uint8Array;
var u16 = Uint16Array;
var i32 = Int32Array;
var fleb = new u8([
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  0,
  1,
  1,
  1,
  1,
  2,
  2,
  2,
  2,
  3,
  3,
  3,
  3,
  4,
  4,
  4,
  4,
  5,
  5,
  5,
  5,
  0,
  /* unused */
  0,
  0,
  /* impossible */
  0
]);
var fdeb = new u8([
  0,
  0,
  0,
  0,
  1,
  1,
  2,
  2,
  3,
  3,
  4,
  4,
  5,
  5,
  6,
  6,
  7,
  7,
  8,
  8,
  9,
  9,
  10,
  10,
  11,
  11,
  12,
  12,
  13,
  13,
  /* unused */
  0,
  0
]);
var clim = new u8([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
var freb = function(eb, start) {
  var b = new u16(31);
  for (var i2 = 0; i2 < 31; ++i2) {
    b[i2] = start += 1 << eb[i2 - 1];
  }
  var r = new i32(b[30]);
  for (var i2 = 1; i2 < 30; ++i2) {
    for (var j = b[i2]; j < b[i2 + 1]; ++j) {
      r[j] = j - b[i2] << 5 | i2;
    }
  }
  return { b, r };
};
var _a = freb(fleb, 2);
var fl = _a.b;
var revfl = _a.r;
fl[28] = 258, revfl[258] = 28;
var _b = freb(fdeb, 0);
var fd = _b.b;
var revfd = _b.r;
var rev = new u16(32768);
for (i = 0; i < 32768; ++i) {
  x = (i & 43690) >> 1 | (i & 21845) << 1;
  x = (x & 52428) >> 2 | (x & 13107) << 2;
  x = (x & 61680) >> 4 | (x & 3855) << 4;
  rev[i] = ((x & 65280) >> 8 | (x & 255) << 8) >> 1;
}
var x;
var i;
var hMap = (function(cd, mb, r) {
  var s = cd.length;
  var i2 = 0;
  var l = new u16(mb);
  for (; i2 < s; ++i2) {
    if (cd[i2])
      ++l[cd[i2] - 1];
  }
  var le = new u16(mb);
  for (i2 = 1; i2 < mb; ++i2) {
    le[i2] = le[i2 - 1] + l[i2 - 1] << 1;
  }
  var co;
  if (r) {
    co = new u16(1 << mb);
    var rvb = 15 - mb;
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        var sv = i2 << 4 | cd[i2];
        var r_1 = mb - cd[i2];
        var v = le[cd[i2] - 1]++ << r_1;
        for (var m = v | (1 << r_1) - 1; v <= m; ++v) {
          co[rev[v] >> rvb] = sv;
        }
      }
    }
  } else {
    co = new u16(s);
    for (i2 = 0; i2 < s; ++i2) {
      if (cd[i2]) {
        co[i2] = rev[le[cd[i2] - 1]++] >> 15 - cd[i2];
      }
    }
  }
  return co;
});
var flt = new u8(288);
for (i = 0; i < 144; ++i)
  flt[i] = 8;
var i;
for (i = 144; i < 256; ++i)
  flt[i] = 9;
var i;
for (i = 256; i < 280; ++i)
  flt[i] = 7;
var i;
for (i = 280; i < 288; ++i)
  flt[i] = 8;
var i;
var fdt = new u8(32);
for (i = 0; i < 32; ++i)
  fdt[i] = 5;
var i;
var flrm = /* @__PURE__ */ hMap(flt, 9, 1);
var fdrm = /* @__PURE__ */ hMap(fdt, 5, 1);
var max = function(a) {
  var m = a[0];
  for (var i2 = 1; i2 < a.length; ++i2) {
    if (a[i2] > m)
      m = a[i2];
  }
  return m;
};
var bits = function(d, p, m) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8) >> (p & 7) & m;
};
var bits16 = function(d, p) {
  var o = p / 8 | 0;
  return (d[o] | d[o + 1] << 8 | d[o + 2] << 16) >> (p & 7);
};
var shft = function(p) {
  return (p + 7) / 8 | 0;
};
var slc = function(v, s, e) {
  if (s == null || s < 0)
    s = 0;
  if (e == null || e > v.length)
    e = v.length;
  return new u8(v.subarray(s, e));
};
var ec = [
  "unexpected EOF",
  "invalid block type",
  "invalid length/literal",
  "invalid distance",
  "stream finished",
  "no stream handler",
  ,
  // determined by compression function
  "no callback",
  "invalid UTF-8 data",
  "invalid extra field",
  "date not in range 1980-2099",
  "filename too long",
  "stream finishing",
  "invalid zip data",
  // determined by unknown compression method
  "comment too long"
];
var err = function(ind, msg, nt) {
  var e = new Error(msg || ec[ind]);
  e.code = ind;
  if (Error.captureStackTrace)
    Error.captureStackTrace(e, err);
  if (!nt)
    throw e;
  return e;
};
var inflt = function(dat, st, buf, dict) {
  var sl = dat.length, dl = dict ? dict.length : 0, tbts = sl * 8;
  var noBuf = !buf, fst = st.i;
  var resize = noBuf || fst != 2;
  var final = st.f || 0, pos = st.p || 0, bt = st.b || 0, lm = st.l, dm = st.d, lbt = st.m, dbt = st.n;
  if (!sl || final && !lm)
    return noBuf ? new u8(0) : buf.subarray(0, st.b || 0);
  if (noBuf)
    buf = new u8(sl * 3);
  var cbuf = function(l2) {
    var bl = buf.length;
    if (l2 > bl) {
      var nbuf = new u8(Math.max(bl * 2, l2));
      nbuf.set(buf);
      buf = nbuf;
    }
  };
  do {
    if (!lm) {
      final = bits(dat, pos, 1);
      var type = bits(dat, pos + 1, 3);
      pos += 3;
      if (!type) {
        var s = shft(pos) + 4, l = dat[s - 4] | dat[s - 3] << 8, t = s + l;
        if (t > sl) {
          if (fst)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + l);
        buf.set(dat.subarray(s, Math.min(t, s + buf.length - bt)), bt);
        st.b = bt += l, st.p = pos = t * 8, st.f = final;
        continue;
      } else if (type == 1)
        lm = flrm, dm = fdrm, lbt = 9, dbt = 5;
      else if (type == 2) {
        var hLit = bits(dat, pos, 31) + 257, hcLen = bits(dat, pos + 10, 15) + 4;
        var tl = hLit + bits(dat, pos + 5, 31) + 1;
        pos += 14;
        var ldt = new u8(tl);
        var clt = new u8(19);
        for (var i2 = 0; i2 < hcLen; ++i2) {
          clt[clim[i2]] = bits(dat, pos + i2 * 3, 7);
        }
        pos += hcLen * 3;
        var clb = max(clt), clbmsk = (1 << clb) - 1;
        var clm = hMap(clt, clb, 1);
        for (var i2 = 0; i2 < tl; ) {
          var r = clm[bits(dat, pos, clbmsk)];
          pos += r & 15;
          var s = r >> 4;
          if (s < 16) {
            ldt[i2++] = s;
          } else {
            var c = 0, n = 0;
            if (s == 16)
              n = 3 + bits(dat, pos, 3), pos += 2, c = ldt[i2 - 1];
            else if (s == 17)
              n = 3 + bits(dat, pos, 7), pos += 3;
            else if (s == 18)
              n = 11 + bits(dat, pos, 127), pos += 7;
            while (n--)
              ldt[i2++] = c;
          }
        }
        var lt = ldt.subarray(0, hLit), dt = ldt.subarray(hLit);
        lbt = max(lt);
        dbt = max(dt);
        lm = hMap(lt, lbt, 1);
        dm = hMap(dt, dbt, 1);
      } else
        err(1);
      if (pos > tbts) {
        if (fst)
          err(0);
        break;
      }
    }
    if (resize)
      cbuf(bt + 131072);
    var lms = (1 << lbt) - 1, dms = (1 << dbt) - 1;
    var lpos = pos;
    for (; ; lpos = pos) {
      var c = lm[bits16(dat, pos) & lms], sym = c >> 4;
      pos += c & 15;
      if (pos > tbts) {
        if (fst)
          err(0);
        break;
      }
      if (!c)
        err(2);
      if (sym < 256)
        buf[bt++] = sym;
      else if (sym == 256) {
        lpos = pos, lm = null;
        break;
      } else {
        var add = sym - 254;
        if (sym > 264) {
          var i2 = sym - 257, b = fleb[i2];
          add = bits(dat, pos, (1 << b) - 1) + fl[i2];
          pos += b;
        }
        var d = dm[bits16(dat, pos) & dms], dsym = d >> 4;
        if (!d)
          err(3);
        pos += d & 15;
        var dt = fd[dsym];
        if (dsym > 3) {
          var b = fdeb[dsym];
          dt += bits16(dat, pos) & (1 << b) - 1, pos += b;
        }
        if (pos > tbts) {
          if (fst)
            err(0);
          break;
        }
        if (resize)
          cbuf(bt + 131072);
        var end = bt + add;
        if (bt < dt) {
          var shift = dl - dt, dend = Math.min(dt, end);
          if (shift + bt < 0)
            err(3);
          for (; bt < dend; ++bt)
            buf[bt] = dict[shift + bt];
        }
        for (; bt < end; ++bt)
          buf[bt] = buf[bt - dt];
      }
    }
    st.l = lm, st.p = lpos, st.b = bt, st.f = final;
    if (lm)
      final = 1, st.m = lbt, st.d = dm, st.n = dbt;
  } while (!final && (resize || bt < buf.length));
  return bt != buf.length && noBuf ? slc(buf, 0, bt) : buf.subarray(0, bt);
};
var et = /* @__PURE__ */ new u8(0);
var b2 = function(d, b) {
  return d[b] | d[b + 1] << 8;
};
var b4 = function(d, b) {
  return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
};
var b8 = function(d, b) {
  return b4(d, b) + b4(d, b + 4) * 4294967296;
};
var Inflate = /* @__PURE__ */ (function() {
  function Inflate2(opts, cb) {
    if (typeof opts == "function")
      cb = opts, opts = {};
    this.ondata = cb;
    var dict = opts && opts.dictionary && opts.dictionary.subarray(-32768);
    this.s = { i: 0, b: dict ? dict.length : 0 };
    this.o = new u8(32768);
    this.p = new u8(0);
    if (dict)
      this.o.set(dict);
  }
  Inflate2.prototype.e = function(c) {
    if (!this.ondata)
      err(5);
    if (this.d)
      err(4);
    if (!this.p.length)
      this.p = c;
    else if (c.length) {
      var n = new u8(this.p.length + c.length);
      n.set(this.p), n.set(c, this.p.length), this.p = n;
    }
  };
  Inflate2.prototype.c = function(final) {
    this.s.i = +(this.d = final || false);
    var bts = this.s.b;
    var dt = inflt(this.p, this.s, this.o);
    this.ondata(slc(dt, bts, this.s.b), this.d);
    this.o = new u8(dt.buffer, dt.byteOffset);
    if (this.s.b > 262144) {
      var w = this.o.subarray(this.s.b - 32768, this.s.b);
      if (this.o.length > 1048575)
        this.o = new u8(524288);
      this.o.set(w), this.s.b = 32768;
    }
    this.p = slc(this.p, this.s.p / 8 | 0), this.s.p &= 7;
  };
  Inflate2.prototype.push = function(chunk, final) {
    this.e(chunk), this.c(final);
  };
  return Inflate2;
})();
var td = typeof TextDecoder != "undefined" && /* @__PURE__ */ new TextDecoder();
var tds = 0;
try {
  td.decode(et, { stream: true });
  tds = 1;
} catch (e) {
}
var dutf8 = function(d) {
  for (var r = "", i2 = 0; ; ) {
    var c = d[i2++];
    var eb = (c > 127) + (c > 223) + (c > 239);
    if (i2 + eb > d.length)
      return { s: r, r: slc(d, i2 - 1) };
    if (!eb)
      r += String.fromCharCode(c);
    else if (eb == 3) {
      c = ((c & 15) << 18 | (d[i2++] & 63) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63) - 65536, r += String.fromCharCode(55296 | c >> 10, 56320 | c & 1023);
    } else if (eb & 1)
      r += String.fromCharCode((c & 31) << 6 | d[i2++] & 63);
    else
      r += String.fromCharCode((c & 15) << 12 | (d[i2++] & 63) << 6 | d[i2++] & 63);
  }
};
function strFromU8(dat, latin1) {
  if (latin1) {
    var r = "";
    for (var i2 = 0; i2 < dat.length; i2 += 16384)
      r += String.fromCharCode.apply(null, dat.subarray(i2, i2 + 16384));
    return r;
  } else if (td) {
    return td.decode(dat);
  } else {
    var _a2 = dutf8(dat), s = _a2.s, r = _a2.r;
    if (r.length)
      err(8);
    return s;
  }
}
var dzs = function(d, u, c) {
  return u ? strFromU8(d) : c ? c(d) : strFromU8(d, true);
};
var rzd = function(e) {
  return new Date((e >> 25) + 1980, (e >> 21 & 15) - 1, e >> 16 & 31, e >> 11 & 31, e >> 5 & 63, (e & 31) << 1);
};
var z64hs = function(d, b, l, sc, su, off) {
  var nsc = sc == 4294967295, nsu = su == 4294967295, noff = off == 4294967295, e = b + l;
  var nf = nsc + nsu + noff;
  if (nf) {
    for (; b + 4 < e; b += 4 + b2(d, b + 2)) {
      if (b2(d, b) == 1) {
        return [
          nsc ? b8(d, b + 4 + 8 * nsu) : sc,
          nsu ? b8(d, b + 4) : su,
          noff ? b8(d, b + 4 + 8 * (nsu + nsc)) : off,
          1
        ];
      }
    }
  }
  return [sc, su, off, 0];
};
var UnzipPassThrough = /* @__PURE__ */ (function() {
  function UnzipPassThrough2() {
  }
  UnzipPassThrough2.prototype.push = function(chunk, final) {
    this.ondata(null, chunk, final);
  };
  UnzipPassThrough2.compression = 0;
  return UnzipPassThrough2;
})();
var UnzipInflate = /* @__PURE__ */ (function() {
  function UnzipInflate2() {
    var _this = this;
    this.i = new Inflate(function(dat, final) {
      _this.ondata(null, dat, final);
    });
  }
  UnzipInflate2.prototype.push = function(chunk, final) {
    try {
      this.i.push(chunk, final);
    } catch (e) {
      this.ondata(e, null, null);
    }
  };
  UnzipInflate2.compression = 8;
  return UnzipInflate2;
})();
var Unzip = /* @__PURE__ */ (function() {
  function Unzip2(cb) {
    this.onfile = cb;
    this.k = [[]];
    this.o = {
      0: UnzipPassThrough
    };
    this.c = 0;
    this.p = et;
  }
  Unzip2.prototype.push = function(chunk, final) {
    var _this = this;
    if (!this.onfile)
      err(5);
    if (!this.p)
      err(4);
    for (; ; ) {
      if (this.c > 0) {
        var len = Math.min(this.c, chunk.length);
        var toAdd = chunk.subarray(0, len);
        this.c -= len;
        if (this.d)
          this.d.push(toAdd, !this.c);
        else
          this.k[0].push(toAdd);
        chunk = chunk.subarray(len);
        if (!chunk.length)
          break;
      } else {
        var f = 0, i2 = 0, is = void 0, buf = void 0;
        if (!this.p.length)
          buf = chunk;
        else if (!chunk.length)
          buf = this.p;
        else {
          buf = new u8(this.p.length + chunk.length);
          buf.set(this.p), buf.set(chunk, this.p.length);
        }
        var l = buf.length, oc = this.c, add = oc && this.d;
        var _loop_2 = function() {
          var sig = b4(buf, i2);
          if (sig == 67324752) {
            f = 1, is = i2;
            this_1.d = null;
            this_1.c = 0;
            var bf = b2(buf, i2 + 6), cmp_1 = b2(buf, i2 + 8), u = bf & 2048, dd = bf & 8, fnl = b2(buf, i2 + 26), es = b2(buf, i2 + 28);
            if (l > i2 + 30 + fnl + es) {
              var chks_3 = [];
              this_1.k[1] = this_1.k[0];
              this_1.k[0] = chks_3;
              f = 2;
              var mtm = rzd(b4(buf, i2 + 10)), lsc = b4(buf, i2 + 18), lsu = b4(buf, i2 + 22);
              var fn_1 = dzs(buf.subarray(i2 + 30, i2 += 30 + fnl), u, this_1.filenameDecoder);
              var _a2 = z64hs(buf, i2, es, lsc, lsu, 0), sc_1 = _a2[0], su_1 = _a2[1], z64 = _a2[3];
              if (dd)
                sc_1 = -1 - z64;
              i2 += es;
              this_1.c = sc_1;
              var d_1;
              var file_1 = {
                name: fn_1,
                compression: cmp_1,
                mtime: mtm,
                start: function() {
                  if (!file_1.ondata)
                    err(5);
                  if (!sc_1)
                    file_1.ondata(null, et, true);
                  else {
                    var ctr = _this.o[cmp_1];
                    if (!ctr)
                      file_1.ondata(err(14, "unknown compression type " + cmp_1, 1), null, null);
                    d_1 = sc_1 < 0 ? new ctr(fn_1) : new ctr(fn_1, sc_1, su_1);
                    d_1.ondata = function(err2, dat3, final2) {
                      file_1.ondata(err2, dat3, final2);
                    };
                    for (var _i = 0, chks_4 = chks_3; _i < chks_4.length; _i++) {
                      var dat2 = chks_4[_i];
                      d_1.push(dat2, false);
                    }
                    if (_this.k[0] == chks_3 && _this.c)
                      _this.d = d_1;
                    else
                      d_1.push(et, true);
                  }
                },
                terminate: function() {
                  if (d_1 && d_1.terminate)
                    d_1.terminate();
                }
              };
              if (sc_1 >= 0)
                file_1.size = sc_1, file_1.originalSize = su_1;
              this_1.onfile(file_1);
            }
            return "break";
          } else if (oc) {
            if (sig == 134695760) {
              is = i2 += 12 + (oc == -2 && 8), f = 3, this_1.c = 0;
              return "break";
            } else if (sig == 33639248) {
              is = i2, f = 3, this_1.c = 0;
              return "break";
            }
          }
        };
        var this_1 = this;
        for (; i2 < l - 4; ++i2) {
          var state_1 = _loop_2();
          if (state_1 === "break")
            break;
        }
        this.p = et;
        if (oc < 0) {
          var dat = f ? buf.subarray(0, is - 12 - (oc == -2 && 8) - (b4(buf, is - 16) == 134695760 && 4)) : buf.subarray(0, i2);
          if (add)
            add.push(dat, !!f);
          else
            this.k[+(f == 2)].push(dat);
        }
        chunk = buf.subarray(i2);
        if (f < 2) {
          this.p = chunk;
          break;
        }
      }
    }
    if (final) {
      if (this.c)
        err(13);
      this.p = null;
    }
  };
  Unzip2.prototype.register = function(decoder) {
    this.o[decoder.compression] = decoder;
  };
  return Unzip2;
})();

// src/core/sources/zip.ts
var Discard = class {
  static compression = 0;
  ondata;
  push() {
  }
};
function* slices(data) {
  for (let i2 = 0; i2 < data.length; i2 += 8192) yield data.subarray(i2, i2 + 8192);
}
async function* bytes(stream) {
  const reader = stream.getReader();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return;
      yield* slices(value);
    }
  } finally {
    await reader.cancel();
  }
}
async function* extract(stream) {
  const pending = [];
  let found = false, complete = false;
  const unzip = new Unzip((file) => {
    if (!found && file.name === "conversations.json") {
      found = true;
      unzip.register(UnzipInflate);
      unzip.register(UnzipPassThrough);
      file.ondata = (error, data, final) => {
        if (error) throw new Error("Cannot decompress conversations.json");
        if (data.length) pending.push(data);
        complete = final;
      };
    } else {
      unzip.register(class extends Discard {
        static compression = file.compression;
      });
      file.ondata = () => {
      };
    }
    file.start();
  });
  let zip;
  for await (const chunk of bytes(stream)) {
    zip ??= chunk[0] === 80;
    if (!zip) {
      yield chunk;
      continue;
    }
    unzip.push(chunk);
    for (const data of pending) yield* slices(data);
    pending.length = 0;
    if (complete) return;
  }
  if (zip) throw new Error("Missing or incomplete conversations.json in ZIP");
}
var quote = 34;
var backslash = 92;
var comma = 44;
var openArray = 91;
var closeArray = 93;
var openObject = 123;
var closeObject = 125;
var maxTotal = 4 * 1024 ** 3;
var maxRow = 64 * 1024 ** 2;
async function* jsonChunks(input, limits = {}) {
  const totalLimit = Math.min(limits.totalBytes ?? maxTotal, maxTotal);
  const rowLimit = Math.min(limits.rowBytes ?? maxRow, maxRow);
  let total = 0, row = 0, depth = 0;
  let quoted = false, escaped = false;
  const bom = [239, 187, 191];
  let matched = 0;
  for await (let chunk of extract("stream" in input ? input.stream() : input)) {
    total += chunk.length;
    if (total > totalLimit) throw new Error(`conversations.json exceeds ${totalLimit} bytes`);
    while (matched < bom.length && chunk.length) {
      if (chunk[0] !== bom[matched]) {
        if (matched) throw new Error("Invalid conversations JSON");
        matched = bom.length;
        break;
      }
      matched++;
      chunk = chunk.subarray(1);
    }
    if (!chunk.length) continue;
    for (let i2 = 0; i2 < chunk.length; i2++) {
      const byte = chunk[i2];
      if (!quoted && depth === 1 && (byte === comma || byte === closeArray)) {
        row = 0;
      } else if (depth && ++row > rowLimit) {
        throw new Error(`Conversation exceeds ${rowLimit} bytes`);
      }
      if (quoted) {
        if (escaped) escaped = false;
        else if (byte === backslash) escaped = true;
        else if (byte === quote) quoted = false;
      } else if (byte === quote) quoted = true;
      else if (byte === openArray || byte === openObject) depth++;
      else if (byte === closeArray || byte === closeObject) depth--;
    }
    yield chunk;
  }
}
function arrayParser(emit) {
  const parser = new JSONParser({ paths: ["$.*"], keepStack: false, stringBufferSize: 64 * 1024 });
  parser.onValue = ({ value, parent }) => {
    if (!Array.isArray(parent)) throw new Error("Expected an array of conversations");
    emit(value);
  };
  parser.onError = () => {
    throw new Error("Invalid conversations JSON");
  };
  return parser;
}
function isRow3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
async function openExport(file, limits) {
  const chunks = jsonChunks(file, limits);
  const prefix = [];
  let prefixBytes = 0;
  const parser = new JSONParser({ paths: [], keepStack: false, stringBufferSize: 8192 });
  let depth = 0;
  let key2;
  let kind;
  parser.onToken = ({ token: token2, value }) => {
    if (kind) return;
    if (!depth && token2 !== tokenType_default.LEFT_BRACKET) throw new Error("Expected an array of conversations");
    if (depth === 2) {
      if (token2 === tokenType_default.LEFT_BRACKET && key2 === "chat_messages") kind = "claude-web";
      if (token2 === tokenType_default.LEFT_BRACE && key2 === "mapping") kind = "chatgpt";
      if (token2 !== tokenType_default.COLON) key2 = token2 === tokenType_default.STRING ? String(value) : void 0;
    }
    if (token2 === tokenType_default.LEFT_BRACKET || token2 === tokenType_default.LEFT_BRACE) depth++;
    if (token2 === tokenType_default.RIGHT_BRACKET || token2 === tokenType_default.RIGHT_BRACE) depth--;
  };
  parser.onError = () => {
    throw new Error("Invalid conversations JSON");
  };
  try {
    while (!kind) {
      const next = await chunks.next();
      if (next.done) throw new Error("Unrecognized web export");
      parser.write(next.value);
      prefixBytes += next.value.length;
      if (!kind && prefixBytes > maxRow) throw new Error("Unrecognized web export in first 64 MiB");
      prefix.push(next.value);
    }
  } catch (error) {
    await chunks.return(void 0);
    throw error;
  }
  const conversations = new ReadableStream({
    start(controller) {
      for (const chunk of prefix) controller.enqueue(chunk);
      prefix.length = 0;
    },
    async pull(controller) {
      const next = await chunks.next();
      if (next.done) controller.close();
      else controller.enqueue(next.value);
    },
    async cancel() {
      await chunks.return(void 0);
    }
  }, { highWaterMark: 0 });
  return { kind, conversations };
}
async function* conversationRows(input) {
  const pending = [];
  const parser = arrayParser((row) => pending.push(row));
  for await (const chunk of jsonChunks(input)) {
    parser.write(chunk);
    yield* pending;
    pending.length = 0;
  }
  if (!parser.isEnded) parser.end();
}

// src/core/sources/web.ts
function name3(value) {
  return typeof value === "string" && value.trim() ? value : void 0;
}
function firstLine(value) {
  return typeof value === "string" ? value.split(/[\r\n\u2028\u2029]/, 1)[0].trim() || void 0 : void 0;
}
var encoder = new TextEncoder();
var salt = crypto.randomUUID();
async function hash(value) {
  const digest2 = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest2, 0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}
async function* webEvents(source4, input, opts, read) {
  const ranges = /* @__PURE__ */ new Map();
  for await (const row of conversationRows(input)) {
    const conversation = isRow3(row) && read(row, opts);
    if (!conversation) {
      opts.onWarn("Invalid " + source4 + " conversation");
      continue;
    }
    const seen = /* @__PURE__ */ new Set();
    let sessionKey;
    const titled = /* @__PURE__ */ new Set();
    for (const message of conversation.messages) {
      const { ts, kind, id } = message;
      const year = new Date(ts).getFullYear();
      if (!Number.isFinite(year)) {
        opts.onWarn("Invalid " + source4 + " timestamp");
        continue;
      }
      if (opts.year !== "all" && year !== opts.year) continue;
      if (seen.has(id)) continue;
      seen.add(id);
      sessionKey ??= await hash(source4 + ":" + conversation.id);
      const range2 = ranges.get(year);
      if (range2) {
        range2.first = Math.min(range2.first, ts);
        range2.last = Math.max(range2.last, ts);
      } else ranges.set(year, { first: ts, last: ts });
      const messageKey = await hash(JSON.stringify([salt, source4, conversation.id, id]));
      const event = { source: source4, sessionKey, ts, kind, messageKey };
      if (kind === "assistant") {
        if (message.model) event.model = message.model;
      } else if (opts.includeText) {
        if (message.text) event.text = message.text;
        if (conversation.title && !titled.has(year)) {
          event.title = conversation.title;
          titled.add(year);
        }
      }
      yield event;
    }
  }
  for (const { first, last } of ranges.values()) {
    const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone);
    opts.onCoverage({ from: clock(first).date, to: clock(last).date });
  }
}

// src/core/sources/chatgpt.ts
function promptLine(content) {
  if (!isRow3(content) || !Array.isArray(content.parts)) return;
  if (content.content_type !== "text" && content.content_type !== "multimodal_text") return;
  return firstLine(content.parts.find((part) => typeof part === "string"));
}
function* messages(mapping, opts) {
  for (const node of Object.values(mapping)) {
    if (isRow3(node) && node.message == null) continue;
    const message = isRow3(node) && isRow3(node.message) ? node.message : {};
    const role = isRow3(message.author) && message.author.role;
    if (role === "system" || role === "tool") continue;
    if (isRow3(message.content) && message.content.content_type === "user_editable_context") continue;
    if (isRow3(message.metadata) && message.metadata.is_visually_hidden_from_conversation === true) continue;
    const id = name3(message.id);
    if (!id || role !== "user" && role !== "assistant") {
      opts.onWarn("Invalid chatgpt message");
      continue;
    }
    const ts = typeof message.create_time === "number" ? message.create_time * 1e3 : NaN;
    if (role === "user") {
      yield { id, ts, kind: "prompt", text: opts.includeText ? promptLine(message.content) : void 0 };
    } else {
      const model = isRow3(message.metadata) ? name3(message.metadata.model_slug) : void 0;
      yield { id, ts, kind: "assistant", model };
    }
  }
}
function chatgptEvents(input, opts) {
  return webEvents("chatgpt", input, opts, (row) => {
    const id = name3(row.id) ?? name3(row.conversation_id);
    if (!id || !isRow3(row.mapping)) return;
    return { id, title: opts.includeText ? firstLine(row.title) : void 0, messages: messages(row.mapping, opts) };
  });
}

// src/core/sources/claude-web.ts
function promptLine2(row) {
  const line = firstLine(row.text);
  if (line || !Array.isArray(row.content)) return line;
  for (const block of row.content) {
    if (isRow3(block) && block.type === "text" && typeof block.text === "string") return firstLine(block.text);
  }
}
function* messages2(rows, opts) {
  for (const row of rows) {
    const message = isRow3(row) ? row : {};
    const id = name3(message.uuid);
    if (!id || message.sender !== "human" && message.sender !== "assistant") {
      opts.onWarn("Invalid claude-web message");
      continue;
    }
    const ts = typeof message.created_at === "string" ? Date.parse(message.created_at) : NaN;
    if (message.sender === "human") {
      yield { id, ts, kind: "prompt", text: opts.includeText ? promptLine2(message) : void 0 };
    } else yield { id, ts, kind: "assistant" };
  }
}
function claudeWebEvents(input, opts) {
  return webEvents("claude-web", input, opts, (row) => {
    const id = name3(row.uuid);
    if (!id || !Array.isArray(row.chat_messages)) return;
    return { id, title: opts.includeText ? firstLine(row.name) : void 0, messages: messages2(row.chat_messages, opts) };
  });
}

// src/cli/export-input.ts
import { createReadStream as createReadStream2 } from "node:fs";
import { Readable } from "node:stream";
function exportInput(file) {
  const input = createReadStream2(file);
  return Readable.toWeb(input, { strategy: { highWaterMark: 1 } });
}

// src/cli/imports.ts
async function* importEvents(files, options2) {
  const seen = /* @__PURE__ */ new Set();
  const ranges = /* @__PURE__ */ new Map();
  for (const file of files) {
    let onCoverage2 = function({ from, to }) {
      dates = from + " to " + to;
      const previous = ranges.get(kind);
      const coverage2 = {
        from: previous && previous.from < from ? previous.from : from,
        to: previous && previous.to > to ? previous.to : to
      };
      ranges.set(kind, coverage2);
      opts.onCoverage(coverage2);
    };
    var onCoverage = onCoverage2;
    const { kind, conversations } = await openExport(exportInput(file));
    const events = kind === "claude-web" ? claudeWebEvents : chatgptEvents;
    const opts = options2(kind);
    const sessions = /* @__PURE__ */ new Set();
    let prompts = 0;
    let dates = "no in-year messages";
    for await (const event of events(conversations, { ...opts, onCoverage: onCoverage2 })) {
      if (seen.has(event.messageKey)) continue;
      seen.add(event.messageKey);
      sessions.add(event.sessionKey);
      if (event.kind === "prompt") prompts++;
      yield event;
    }
    const count3 = sessions.size;
    console.error(`${kind}: ${count3} conversation${count3 === 1 ? "" : "s"}, ${prompts} prompt${prompts === 1 ? "" : "s"}, ${dates}`);
  }
}

// src/cli/build.ts
import { chmod, mkdir as mkdir3, readFile as readFile4 } from "node:fs/promises";
import { join as join6 } from "node:path";

// src/core/badges.ts
var badgeNames = /* @__PURE__ */ new Map([
  ["streak7", "Seven Day Streak"],
  ["streak30", "Thirty Day Streak"],
  ["centurion", "Centurion"],
  ["fullCalendar", "Full Calendar"],
  ["midnightOil", "Midnight Oil"],
  ["longHaul", "Long Haul"],
  ["modelCollector", "Model Collector"],
  ["toolbox", "Toolbox"],
  ["bilingual", "Bilingual"],
  ["commitMachine", "Commit Machine"],
  ["polite", "Polite"]
]);
function computeBadges(s) {
  const badges = [];
  function award(id, value, threshold) {
    if (value >= threshold) badges.push({ id, name: badgeNames.get(id), value });
  }
  award("streak7", s.longestStreak.days, 7);
  award("streak30", s.longestStreak.days, 30);
  award("centurion", s.activeDays, 100);
  award("fullCalendar", s.months.filter((n) => n > 0).length, 12);
  award("midnightOil", s.midnightDays ?? 0, 20);
  award("longHaul", s.longestSession.minutes, 240);
  award("modelCollector", new Set(s.models.filter((m) => m.name !== "unknown").map((m) => m.family)).size, 4);
  award("toolbox", s.toolCalls, 1e3);
  award("bilingual", [s.bySource["claude-code"], s.bySource.codex].filter((x2) => x2.sessions > 0).length, 2);
  award("commitMachine", s.commits.count, 1e3);
  if (s.prompts) award("polite", 100 * s.phrases.thanks / s.prompts, 5);
  return badges;
}

// src/core/pricing.json
var pricing_default = {
  asOf: "2026-12-12",
  models: [
    {
      match: "^claude-fable-5-2$",
      input: 8,
      output: 40,
      cacheWrite: 10,
      cacheRead: 0.2,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-fable-5-1$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 0.25,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-fable-5$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 1,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-haiku-5-5$",
      input: 0.1,
      output: 0.5,
      cacheWrite: 0.125,
      cacheRead: 0.01,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-haiku-4-5(?:-20251001)?$",
      input: 1,
      output: 5,
      cacheWrite: 1.25,
      cacheRead: 0.1,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-mythos-5-2$",
      input: 8,
      output: 40,
      cacheWrite: 10,
      cacheRead: 0.2,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-mythos-5-1$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 0.25,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-mythos-5$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 1,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-5-5$",
      input: 4,
      output: 20,
      cacheWrite: 5,
      cacheRead: 0.2,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-8$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-7$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-6$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-5(?:-20251101)?$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4-1(?:-20250805)?$",
      input: 15,
      output: 75,
      cacheWrite: 18.75,
      cacheRead: 1.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-5$",
      input: 5,
      output: 25,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-opus-4(?:-20250514)?$",
      input: 15,
      output: 75,
      cacheWrite: 18.75,
      cacheRead: 1.5,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-5-5$",
      input: 2,
      output: 10,
      cacheWrite: 2.5,
      cacheRead: 0.1,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-4-6$",
      input: 3,
      output: 15,
      cacheWrite: 3.75,
      cacheRead: 0.3,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-4-5(?:-20250929)?$",
      input: 3,
      output: 15,
      cacheWrite: 3.75,
      cacheRead: 0.3,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-5$",
      input: 2,
      output: 10,
      cacheWrite: 2.5,
      cacheRead: 0.2,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^claude-sonnet-4(?:-20250514)?$",
      input: 3,
      output: 15,
      cacheWrite: 3.75,
      cacheRead: 0.3,
      source: "https://platform.claude.com/docs/en/about-claude/pricing"
    },
    {
      match: "^gpt-5\\.3-codex$",
      input: 1.75,
      output: 14,
      cacheWrite: 0,
      cacheRead: 0.175,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.6-terra$",
      input: 2,
      output: 12,
      cacheWrite: 2.5,
      cacheRead: 0.2,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.6-luna$",
      input: 0.2,
      output: 1.2,
      cacheWrite: 0.25,
      cacheRead: 0.02,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.6-sol$",
      input: 5,
      output: 30,
      cacheWrite: 6.25,
      cacheRead: 0.5,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-6\\.3-astra$",
      input: 8,
      output: 40,
      cacheWrite: 10,
      cacheRead: 0.4,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-6\\.2-astra$",
      input: 8,
      output: 40,
      cacheWrite: 10,
      cacheRead: 0.4,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-6\\.1-sol$",
      input: 2,
      output: 10,
      cacheWrite: 2.5,
      cacheRead: 0.1,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-6-astra$",
      input: 10,
      output: 50,
      cacheWrite: 12.5,
      cacheRead: 1,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.4$",
      input: 2.5,
      output: 15,
      cacheWrite: 0,
      cacheRead: 0.25,
      source: "https://developers.openai.com/api/docs/pricing/"
    },
    {
      match: "^gpt-5\\.5$",
      input: 5,
      output: 30,
      cacheWrite: 0,
      cacheRead: 0.5,
      source: "https://developers.openai.com/api/docs/pricing/"
    }
  ]
};

// src/core/pricing.ts
var defaultPricing = pricing_default;
function priceFor(model, t) {
  return t.models.find((row) => new RegExp(row.match, "i").test(model));
}
function costUsd(tokens2, p) {
  return (tokens2.input * p.input + tokens2.output * p.output + tokens2.cacheWrite * p.cacheWrite + tokens2.cacheRead * p.cacheRead) / 1e6;
}

// src/core/session.ts
var slotMs = 15 * 6e4;
var maxSlots = 4 * 96;
function validTrace({ start, activity: activity2, elapsedMinutes }) {
  if (start !== void 0) {
    if (typeof start !== "string" || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(start)) return false;
    const time = Date.parse(start + "Z");
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 16) !== start) return false;
  }
  return (activity2 === void 0 || Array.isArray(activity2) && activity2.length <= maxSlots && activity2.every((n) => Number.isSafeInteger(n) && n >= 0)) && (elapsedMinutes === void 0 || typeof elapsedMinutes === "number" && Number.isFinite(elapsedMinutes) && elapsedMinutes >= 0);
}

// src/core/stats-builder.ts
var pad = (n) => String(n).padStart(2, "0");
var hours = () => Array(24).fill(0);
var emptyTokens = () => ({ input: 0, output: 0, cacheWrite: 0, cacheRead: 0 });
function addTokens(target, delta) {
  target.input += delta.input;
  target.output += delta.output;
  target.cacheWrite += delta.cacheWrite;
  target.cacheRead += delta.cacheRead;
}
function newDay() {
  return {
    prompts: 0,
    assistant: 0,
    tools: 0,
    interrupts: 0,
    sessions: [],
    minutes: 0,
    slots: "0".repeat(24),
    midnightPrompt: false,
    tokens: emptyTokens(),
    bySource: { "claude-code": 0, codex: 0, "claude-web": 0, chatgpt: 0 }
  };
}
function newProject() {
  return {
    sessions: [],
    days: [],
    prompts: 0,
    tools: 0,
    commitKeys: [],
    added: 0,
    deleted: 0,
    hours: hours(),
    tokensByModel: /* @__PURE__ */ Object.create(null)
  };
}
var StatsBuilder = class {
  clock;
  raw;
  times = /* @__PURE__ */ new Map();
  promptTimes = /* @__PURE__ */ new Map();
  messages = /* @__PURE__ */ new Set();
  commits = /* @__PURE__ */ new Set();
  members = /* @__PURE__ */ new Map();
  constructor(year, timeZone) {
    this.clock = localClock(timeZone);
    this.raw = {
      year,
      timeZone,
      days: {},
      hours: hours(),
      sessions: /* @__PURE__ */ Object.create(null),
      projects: /* @__PURE__ */ Object.create(null),
      models: /* @__PURE__ */ Object.create(null),
      tools: /* @__PURE__ */ Object.create(null),
      tokensBySource: {},
      coverage: {},
      warnings: [],
      phrases: { thanks: 0, please: 0, sorry: 0, wait: 0, perfect: 0, wtf: 0, lgtm: 0, again: 0 }
    };
  }
  setCoverage(source4, coverage2) {
    this.raw.coverage[source4] = { ...coverage2 };
  }
  warn(msg) {
    this.raw.warnings.push(msg);
  }
  include(list2, key2) {
    let seen = this.members.get(list2);
    if (!seen) this.members.set(list2, seen = /* @__PURE__ */ new Set());
    if (seen.has(key2)) return;
    seen.add(key2);
    list2.push(key2);
  }
  add(e) {
    const { date: date4, hour: hour2 } = this.clock(e.ts);
    const raw = this.raw;
    if (!date4.startsWith(`${raw.year}-`)) return;
    if (e.kind === "commit") {
      if (!e.commit || this.commits.has(e.commit.key)) return;
      this.commits.add(e.commit.key);
      const project2 = raw.projects[e.project ?? "unknown"] ??= newProject();
      project2.commitKeys.push(e.commit.key);
      const { added, deleted } = e.commit;
      const lines2 = project2.commitLines ??= /* @__PURE__ */ Object.create(null);
      lines2[e.commit.key] = { added, deleted };
      project2.added += e.commit.added;
      project2.deleted += e.commit.deleted;
      return;
    }
    if ((e.kind === "assistant" || e.kind === "prompt") && e.messageKey !== void 0) {
      const key2 = e.source + ":" + e.messageKey;
      if (this.messages.has(key2)) return;
      this.messages.add(key2);
    }
    const { sessionKey, ts, source: source4 } = e;
    const day = raw.days[date4] ??= newDay();
    const session = raw.sessions[sessionKey] ??= { source: source4, first: ts, last: ts, prompts: 0, tools: 0, minutes: 0 };
    session.first = Math.min(session.first, ts);
    session.last = Math.max(session.last, ts);
    if (e.project !== void 0) session.project ??= e.project;
    let times = this.times.get(sessionKey);
    if (!times) this.times.set(sessionKey, times = []);
    times.push(ts);
    this.include(day.sessions, sessionKey);
    const project = e.project === void 0 ? void 0 : raw.projects[e.project] ??= newProject();
    if (project) this.include(project.sessions, sessionKey);
    switch (e.kind) {
      case "prompt": {
        day.prompts++;
        day.bySource[source4]++;
        if (hour2 < 5) day.midnightPrompt = true;
        raw.hours[hour2]++;
        session.prompts++;
        let prompts = this.promptTimes.get(sessionKey);
        if (!prompts) this.promptTimes.set(sessionKey, prompts = []);
        prompts.push(ts);
        if (e.historyOnly) session.historyOnly = true;
        if (project) {
          this.include(project.days, date4);
          project.prompts++;
          project.hours[hour2]++;
        }
        if (e.phraseHits) {
          for (const key2 of phraseKeys) raw.phrases[key2] += e.phraseHits[key2] ?? 0;
        }
        break;
      }
      case "tool": {
        const name4 = e.tool ?? "other";
        raw.tools[name4] = (raw.tools[name4] ?? 0) + 1;
        day.tools++;
        session.tools++;
        if (project) project.tools++;
        break;
      }
      case "interrupt":
        day.interrupts++;
        session.interrupts = (session.interrupts ?? 0) + 1;
        break;
      case "assistant": {
        day.assistant++;
        if (!e.model && !e.tokens) break;
        const model = e.model ?? "unknown";
        const usage3 = raw.models[model] ??= { ...emptyTokens(), messages: 0 };
        usage3.messages++;
        if (!e.tokens) break;
        addTokens(usage3, e.tokens);
        addTokens(day.tokens, e.tokens);
        const sourceModels = raw.tokensBySource[source4] ??= /* @__PURE__ */ Object.create(null);
        addTokens(sourceModels[model] ??= emptyTokens(), e.tokens);
        if (project) addTokens(project.tokensByModel[model] ??= emptyTokens(), e.tokens);
        break;
      }
    }
  }
  result() {
    const slots = /* @__PURE__ */ new Map();
    for (const day of Object.values(this.raw.days)) day.minutes = 0;
    for (const [key2, times] of this.times) {
      const session = this.raw.sessions[key2];
      const prompts = this.promptTimes.get(key2);
      if (!prompts) continue;
      const { date: date4, hour: hour2, minute } = this.clock(session.first);
      session.start = date4 + "T" + pad(hour2) + ":" + pad(minute);
      const elapsed = session.last - session.first;
      const bins = Math.min(maxSlots, Math.floor(elapsed / slotMs) + 1);
      session.activity = Array(bins).fill(0);
      for (const ts of prompts) {
        const slot = Math.floor((ts - session.first) / slotMs);
        if (slot < bins) session.activity[slot]++;
      }
      times.sort((a, b) => a - b);
      let active = 0;
      for (let i2 = 0; i2 < times.length; i2++) {
        const { date: date5, hour: hour3, minute: minute2 } = this.clock(times[i2]);
        const slot = hour3 * 4 + Math.floor(minute2 / 15);
        slots.set(date5, (slots.get(date5) ?? 0n) | 1n << BigInt(slot));
        if (!i2) continue;
        const gap = times[i2] - times[i2 - 1];
        if (gap === 0 || gap > 30 * 6e4) continue;
        active += gap;
        this.raw.days[date5].minutes += gap / 6e4;
      }
      session.minutes = active / 6e4;
      if (elapsed > active) session.elapsedMinutes = elapsed / 6e4;
      else delete session.elapsedMinutes;
    }
    for (const [date4, bits2] of slots) this.raw.days[date4].slots = bits2.toString(16).padStart(24, "0");
    return this.raw;
  }
};

// src/core/derive.ts
var sources = ["claude-code", "codex", "claude-web", "chatgpt"];
var families = [
  [/^claude-opus/i, "claude-opus"],
  [/^claude-sonnet/i, "claude-sonnet"],
  [/^claude-haiku/i, "claude-haiku"],
  [/^claude-fable/i, "claude-fable"],
  [/^gpt-.*-sol/i, "gpt-sol"],
  [/^gpt-.*-astra/i, "gpt-astra"],
  [/^gpt-/i, "gpt"],
  [/^o\d/i, "o"]
];
var categories = /* @__PURE__ */ new Map([
  ["Edit", "edit"],
  ["Write", "edit"],
  ["MultiEdit", "edit"],
  ["apply_patch", "edit"],
  ["Read", "read"],
  ["Grep", "search"],
  ["Glob", "search"],
  ["Bash", "shell"],
  ["shell", "shell"],
  ["exec_command", "shell"],
  ["WebFetch", "web"],
  ["WebSearch", "web"],
  ["web_search", "web"],
  ["Agent", "agent"],
  ["Task", "agent"]
]);
function peak(hours2, width) {
  const sums = hours2.map((value, i2) => {
    for (let j = 1; j < width; j++) value += hours2[(i2 + j) % 24];
    return value;
  });
  return sums.indexOf(Math.max(...sums));
}
function costs(raw, table) {
  const cost = {
    usd: 0,
    asOf: table.asOf,
    unpriced: [],
    byModel: /* @__PURE__ */ Object.create(null),
    byProject: /* @__PURE__ */ Object.create(null),
    bySource: { "claude-code": 0, codex: 0, "claude-web": 0, chatgpt: 0 }
  };
  const prices = new Map(Object.entries(raw.models).filter(([, t]) => t.input || t.output || t.cacheRead || t.cacheWrite).map(([name4]) => [name4, priceFor(name4, table)]));
  function subtotal(models) {
    let usd = 0;
    for (const [name4, tokens2] of Object.entries(models)) {
      const price = prices.get(name4);
      if (price) usd += costUsd(tokens2, price);
    }
    return usd;
  }
  for (const [name4, price] of prices) {
    if (!price) cost.unpriced.push(name4);
    else {
      cost.byModel[name4] = costUsd(raw.models[name4], price);
      cost.usd += cost.byModel[name4];
    }
  }
  for (const source4 of sources) cost.bySource[source4] = subtotal(raw.tokensBySource?.[source4] ?? {});
  for (const [label, project] of Object.entries(raw.projects))
    cost.byProject[label] = subtotal(project.tokensByModel);
  return cost;
}
function usage(raw) {
  const tokens2 = { ...emptyTokens(), total: 0 };
  const models = Object.entries(raw.models).map(([name4, { messages: messages3, ...counts2 }]) => {
    addTokens(tokens2, counts2);
    const family = families.find(([pattern]) => pattern.test(name4))?.[1] ?? "other";
    return { name: name4, family, tokens: counts2, messages: messages3 };
  });
  tokens2.total = tokens2.input + tokens2.output + tokens2.cacheRead + tokens2.cacheWrite;
  const toolCategories = {
    edit: 0,
    read: 0,
    search: 0,
    shell: 0,
    web: 0,
    agent: 0,
    other: 0
  };
  let mcpToolCalls = 0;
  for (const [name4, count3] of Object.entries(raw.tools)) {
    if (name4.startsWith("mcp__")) mcpToolCalls += count3;
    toolCategories[categories.get(name4) ?? "other"] += count3;
  }
  return { tokens: tokens2, models, toolCategories, mcpToolCalls };
}
function growth(raw, dates) {
  const { since, until, comparable } = transcriptCoverage(raw.coverage);
  const span = dates.filter((d) => d >= since && d <= until);
  const clock = localClock(raw.timeZone);
  function window(days) {
    let count3 = 0, minutes = 0, prompts = 0, tools = 0, interrupts = 0;
    if (!comparable || span.length < 2 * growthDays) return { count: count3, minutes, prompts, tools, interrupts };
    for (const s of Object.values(raw.sessions)) {
      if (!s.prompts || s.historyOnly || !raw.coverage[s.source]?.transcriptFrom) continue;
      if (clock(s.first).date < days[0] || clock(s.last).date > days[days.length - 1]) continue;
      count3++;
      minutes += s.minutes;
      prompts += s.prompts;
      tools += s.tools;
      interrupts += s.interrupts ?? 0;
    }
    return { count: count3, minutes, prompts, tools, interrupts };
  }
  const early = window(span.slice(0, growthDays));
  const late = window(span.slice(-growthDays));
  function compare2(metric, denominator) {
    if (!early[denominator] || !late[denominator]) return { early: 0, late: 0 };
    return { early: early[metric] / early[denominator], late: late[metric] / late[denominator] };
  }
  return {
    sessionMinutes: compare2("minutes", "count"),
    autonomy: compare2("tools", "prompts"),
    interruptsPerSession: compare2("interrupts", "count")
  };
}
function countSessions(raw) {
  const runs = Object.values(raw.sessions);
  const sessions = runs.filter((s) => s.prompts > 0).length;
  return { sessions, agentRuns: runs.length - sessions };
}
function activity(raw) {
  const dates = calendar(raw.year);
  const observed = Object.keys(raw.days).sort();
  const coverage2 = Object.values(raw.coverage);
  const covered = coverage2.length ? dates.filter((date4) => coverage2.some((c) => c.from <= date4 && date4 <= c.to)) : dates.filter((date4) => date4 >= observed[0] && date4 <= observed[observed.length - 1]);
  const daily = dates.map((date4) => raw.days[date4]?.prompts ?? 0);
  const months = Array(12).fill(0);
  let activeDays = 0, midnightDays = 0, prompts = 0, toolCalls = 0, interrupts = 0;
  let run2 = 0, currentStreak = 0;
  let longestStreak = { days: 0, from: "", to: "" };
  let totalMinutes = 0;
  let biggestDay = { date: "", prompts: 0, activeMinutes: 0 };
  const bySource = Object.fromEntries(sources.map((source4) => [source4, { prompts: 0, sessions: 0, agentRuns: 0, share: 0 }]));
  for (const [i2, date4] of dates.entries()) {
    const day = raw.days[date4];
    if (day) {
      prompts += day.prompts;
      toolCalls += day.tools;
      interrupts += day.interrupts;
      if (day.midnightPrompt) midnightDays++;
      for (const source4 of sources) bySource[source4].prompts += day.bySource[source4];
      const activeMinutes = BigInt("0x" + day.slots).toString(2).replaceAll("0", "").length * 15;
      totalMinutes += activeMinutes;
      if (day.prompts > biggestDay.prompts)
        biggestDay = { date: date4, prompts: day.prompts, activeMinutes };
    }
    if (daily[i2]) {
      activeDays++;
      months[Number(date4.slice(5, 7)) - 1] += daily[i2];
      run2++;
      if (run2 > longestStreak.days)
        longestStreak = { days: run2, from: dates[i2 - run2 + 1], to: date4 };
    } else run2 = 0;
    if (date4 === covered.at(-1)) currentStreak = run2;
  }
  let longestSession = { minutes: 0, prompts: 0 };
  for (const { source: source4, minutes = 0, prompts: prompts2, project, start: start2, activity: activity2, elapsedMinutes } of Object.values(raw.sessions)) {
    if (prompts2 === 0) {
      bySource[source4].agentRuns++;
      continue;
    }
    bySource[source4].sessions++;
    if (minutes > longestSession.minutes || minutes === longestSession.minutes && prompts2 > longestSession.prompts)
      longestSession = { minutes, prompts: prompts2, project, start: start2, activity: activity2, elapsedMinutes };
  }
  for (const item of Object.values(bySource)) item.share = prompts ? item.prompts / prompts : 0;
  const start = peak(raw.hours, 3);
  const peakHours = [start, (start + 3) % 24];
  return {
    activeHours: Math.round(totalMinutes / 60 * 10) / 10,
    daily,
    months,
    activeDays,
    midnightDays,
    prompts,
    toolCalls,
    interrupts,
    currentStreak,
    longestStreak,
    biggestDay,
    bySource,
    ...countSessions(raw),
    longestSession,
    hours: raw.hours,
    peakHours,
    growth: growth(raw, dates)
  };
}
function derive(raw, pricing) {
  const cost = costs(raw, pricing);
  const commits2 = { count: 0, added: 0, deleted: 0 };
  const projects = Object.entries(raw.projects).map(([label, p]) => {
    commits2.count += p.commitKeys.length;
    commits2.added += p.added;
    commits2.deleted += p.deleted;
    const sessions = p.sessions.map((key2) => raw.sessions[key2]).filter((s) => s?.prompts > 0);
    return {
      label,
      sessions: sessions.length,
      cliSessions: sessions.filter((s) => s.source === "claude-code" || s.source === "codex").length,
      activeDays: p.days.length,
      prompts: p.prompts,
      commits: p.commitKeys.length,
      added: p.added,
      deleted: p.deleted,
      peakHour: p.hours.some(Boolean) ? peak(p.hours, 1) : null,
      costUsd: cost.byProject[label]
    };
  }).sort((a, b) => b.activeDays - a.activeDays);
  const stats2 = {
    ...activity(raw),
    ...usage(raw),
    projects,
    commits: commits2,
    cost,
    phrases: raw.phrases,
    coverage: raw.coverage,
    badges: []
  };
  stats2.badges = computeBadges(stats2);
  return stats2;
}

// src/core/stats-file.ts
import { createHash as createHash3, randomUUID } from "node:crypto";
import { readFile as readFile2, writeFile, rename, rm } from "node:fs/promises";
import { hostname } from "node:os";

// src/core/parse-stats.ts
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function hasAggregates(raw) {
  return isRecord(raw) && Number.isInteger(raw.year) && typeof raw.timeZone === "string" && Array.isArray(raw.hours) && raw.hours.length === 24 && Array.isArray(raw.warnings) && isRecord(raw.projects) && isRecord(raw.models) && isRecord(raw.tokensBySource) && isRecord(raw.tools) && isRecord(raw.phrases) && isRecord(raw.coverage) && isRecord(raw.days) && Object.values(raw.days).every((day) => isRecord(day) && typeof day.midnightPrompt === "boolean" && typeof day.slots === "string" && /^[0-9a-f]{24}$/i.test(day.slots)) && isRecord(raw.sessions) && Object.values(raw.sessions).every((s) => isRecord(s) && typeof s.minutes === "number" && validTrace(s));
}
function parseStatsFile(file) {
  if (!file || typeof file !== "object" || !("kind" in file) || file.kind !== "yearwoven.stats")
    throw new Error("Invalid stats file kind. Expected yearwoven.stats");
  if (!("schemaVersion" in file) || file.schemaVersion !== 1)
    throw new Error("Unsupported stats file schemaVersion. Expected 1");
  if (!("machine" in file) || typeof file.machine !== "string" || "machines" in file && (!Array.isArray(file.machines) || !file.machines.length || !file.machines.every((id) => typeof id === "string" && id.length)) || !("tool" in file) || typeof file.tool !== "string" || !("generatedAt" in file) || typeof file.generatedAt !== "string" || !("raw" in file) || !hasAggregates(file.raw))
    throw new Error("Incomplete yearwoven.stats file");
  const stats2 = file;
  return { ...stats2, machines: stats2.machines ?? [stats2.machine] };
}

// src/core/stats-file.ts
function machineId() {
  return createHash3("sha256").update(hostname()).digest("hex").slice(0, 8);
}
function createStatsFile(raw, tool, machines) {
  const machine = machineId();
  return { kind: "yearwoven.stats", schemaVersion: 1, tool, machine, machines: machines ?? [machine], generatedAt: (/* @__PURE__ */ new Date()).toISOString(), raw };
}
async function writeStatsFile(path, f) {
  await writePrivate(path, JSON.stringify(f) + "\n");
}
async function writePrivate(path, text2) {
  const temp = path + "." + randomUUID();
  try {
    await writeFile(temp, text2, { flag: "wx", mode: 384 });
    await rename(temp, path);
  } finally {
    await rm(temp, { force: true });
  }
}

// src/core/scrub.ts
var marker = "\xABredacted\xBB";
var normalize = (text2) => text2.normalize("NFKC").replace(new RegExp("\\p{Cf}", "gu"), "");
var pathStart = /(?:(?<!\w)[a-z]:[\\/]|\\\\|~\/|\$\{?HOME\}?\/|(?<![\w/:.])\/(?=(?:home|Users|etc|var|tmp|opt|mnt)\b|[^\s/<>"']+\/[^\s<>"']))/;
var ipv6 = /(?<![\w:])(?:[\da-f]{0,4}:){2,8}(?:(?:\d{1,3}\.){3}\d{1,3}|[\da-f]{0,4})(?:%[\w.-]+)?(?![\w:])/gi;
var phone = /(\b\d{4}-\d{2}-\d{2}(?=\s+\d{1,2}:\d{2}))|\+?\(?(?:\d[ ().-]*){8}\d(?:[ ().-]*\d)*/g;
var longToken = /[\w+/-]{32,}={0,2}/g;
var assignment = /((?<![\w-])(?=[\w-]*(?:pass|pwd|token|secret|api[_ -]?key|private[_-]?key|access[_-]?key))[\w-]+(?: key)?["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\\r\n]){4,}"?|'(?:\\.|[^'\\\r\n]){4,}'?|(?!["'])[^\s,;]{4,})/gi;
function looksLikeAddress(value) {
  const address = value.split("%", 1)[0];
  const groups = address.split(":").filter(Boolean);
  if (groups.length >= 4) return true;
  if (address.includes("::") && (groups.length === 1 || groups.some((g) => g.length >= 4))) return true;
  return groups.some((g) => g.length > 1) && groups.filter((g) => /[a-f]/i.test(g)).length >= 2;
}
function looksLikeToken(value) {
  if (/^[\da-f]{32,}$/i.test(value)) return true;
  if (value.includes("/")) return /[+=]/.test(value);
  return /[a-z]/i.test(value) && /[\d+=]/.test(value);
}
var patterns2 = [
  /\bauthorization:\s*(?:basic|bearer)\s+\S+/gi,
  /(?<!\S)(?:--(?:token|password|api-key|secret)|-p(?=\s+\S{4,}))\s+(?:"[^"\r\n]*"?|'[^'\r\n]*'?|\S+)/gi,
  // An unquoted home directory can contain spaces. Keep the uncertain tail private.
  /(?:[a-z]:[\\/]users[\\/]|\/Users\/|\/home\/)[^\s"']+\s+[^\\/\r\n"']*[\\/][^\r\n"']*/gi,
  /-----BEGIN [A-Z0-9 ]+-----[\s\S]*?(?:-----END [A-Z0-9 ]+-----|$)/gi,
  /(?:[a-z][\w+.-]{0,30}:\/\/|www\.)[^\s<>"']+/gi,
  /(?<![\w.-])[\w.-]+\.(?:com|net|org|io|dev|ai|co|app|me|info|biz|xyz)\b(?:\/[^\s<>"']*)?/gi,
  /(?<![\p{L}\p{N}_.%+-])[\p{L}\p{N}_.%+-]+@[\p{L}\p{N}_.-]+/gu,
  new RegExp(pathStart.source + /[^\s<>"']+/.source, "gi"),
  new RegExp(/(["'])/.source + pathStart.source + String.raw`[^"'\r\n]*\1`, "gi"),
  /eyJ[\w-]*\.[\w-]+\.[\w-]+/g,
  /(?<![\p{L}\p{N}_])(?:(?:sk[-_]|pk_(?:live|test)_|gh[pousr]_|github_pat_|xox[a-z]-|AIza|bearer\s+)[\w.+/=-]+|AKIA[0-9A-Z]{16})/giu,
  ipv6,
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  phone,
  longToken,
  assignment
];
function identityPattern({ redact = [] } = {}) {
  const terms = redact.map(normalize).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!terms.length) return;
  const literals = terms.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return new RegExp("(?<![\\p{L}\\p{N}_])(?:" + literals + ")(?![\\p{L}\\p{N}_])", "giu");
}
function createScrubber(options2) {
  const identity = identityPattern(options2);
  const checks = identity ? [...patterns2, identity] : patterns2;
  return (raw) => {
    const text2 = normalize(raw);
    const ranges = [];
    for (const pattern of checks) {
      let match;
      while (match = pattern.exec(text2)) {
        if (pattern === phone && match[1]) continue;
        if (pattern === ipv6 && !looksLikeAddress(match[0])) continue;
        if (pattern === longToken && !looksLikeToken(match[0])) continue;
        const start = match.index + (pattern === assignment ? match[1].length : 0);
        ranges.push({ start, end: match.index + match[0].length });
      }
    }
    let result = "", offset = 0;
    for (const { start, end } of ranges.sort((a, b) => a.start - b.start)) {
      if (start >= offset) result += text2.slice(offset, start) + marker;
      offset = Math.max(offset, end);
    }
    return result + text2.slice(offset);
  };
}

// src/core/digest.ts
var DIGEST_LIMIT = { cli: 2e5, web: 3e4 };
var encoder2 = new TextEncoder();
var bytes2 = (value) => encoder2.encode(JSON.stringify(value)).length;
function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function compareSamples(a, b) {
  return compare(a.text, b.text) || a.month - b.month || compare(a.source, b.source) || compare(a.project ?? "", b.project ?? "");
}
function sampler(seed, options2) {
  const clean = createScrubber(options2);
  const privateLabel = (label) => clean(label) !== label;
  const months = Array.from({ length: 12 }, () => ({ unique: /* @__PURE__ */ new Map(), count: 0 }));
  const projects = /* @__PURE__ */ new Map();
  function excerpt(raw) {
    const line = raw.split(/[\r\n\u2028\u2029]/, 1)[0].trim();
    if ([...line].length < 12) return "";
    const text2 = [...clean(line)].slice(0, 120).join("").replace(/«[^»]*$/, "").trim();
    return [...text2].length >= 12 ? text2 : "";
  }
  function addProject(label, text2) {
    if (!projects.has(label)) projects.set(label, /* @__PURE__ */ new Set());
    projects.get(label).add(text2);
  }
  function add(month, source4, raw, label) {
    const text2 = excerpt(raw);
    if (!text2) return;
    const project2 = label && !privateLabel(label) ? label : void 0;
    const group = months[month - 1];
    group.count++;
    if (project2) addProject(project2, text2);
    const sample = { month, source: source4, ...project2 && { project: project2 }, text: text2 };
    const previous = group.unique.get(text2);
    if (!previous || compareSamples(sample, previous) < 0) group.unique.set(text2, sample);
  }
  function shuffle(items) {
    for (let i2 = items.length - 1; i2 > 0; i2--) {
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      const j = Math.floor(seed / 2 ** 32 * (i2 + 1));
      const item = items[i2];
      items[i2] = items[j];
      items[j] = item;
    }
    return items;
  }
  function finish(year, profile, available) {
    const digest2 = {
      kind: "yearwoven.digest",
      schemaVersion: 1,
      year,
      profile,
      samples: [],
      projects: [],
      statKeys: [...statKeys],
      available
    };
    let remaining = DIGEST_LIMIT[profile] - bytes2(digest2) - 1;
    let budget = remaining * 0.2;
    for (const [label, texts] of shuffle([...projects].sort(([a], [b]) => compare(a, b)))) {
      const project2 = { label, samples: shuffle([...texts].sort()).slice(0, 8) };
      while (project2.samples.length && bytes2(project2) + 1 > budget) project2.samples.pop();
      if (!project2.samples.length) continue;
      const size = bytes2(project2) + 1;
      digest2.projects.push(project2);
      budget -= size;
      remaining -= size;
    }
    const attributed = /* @__PURE__ */ new Set();
    const groups = months.map(({ unique, count: count3 }) => {
      const pool = [], alternatives = [];
      for (const sample of shuffle([...unique.values()].sort(compareSamples))) {
        if (attributed.has(sample.text)) alternatives.push(sample);
        else pool.push(sample);
        attributed.add(sample.text);
      }
      return { pool, alternatives, count: count3, taken: 0 };
    });
    const reserved = /* @__PURE__ */ new Map();
    function reserve(index, visited) {
      if (visited.has(index)) return false;
      visited.add(index);
      const { pool, alternatives } = groups[index];
      for (const sample of pool.concat(alternatives)) {
        const owner = reserved.get(sample.text);
        if (!owner || reserve(owner.month - 1, visited)) {
          reserved.set(sample.text, sample);
          return true;
        }
      }
      return false;
    }
    groups.forEach((_, i2) => reserve(i2, /* @__PURE__ */ new Set()));
    const seen = /* @__PURE__ */ new Set();
    function take(sample) {
      if (seen.has(sample.text)) return;
      const size = bytes2(sample) + 1;
      if (size > remaining) return;
      seen.add(sample.text);
      digest2.samples.push(sample);
      groups[sample.month - 1].taken++;
      remaining -= size;
    }
    for (const sample of reserved.values()) take(sample);
    const minimum = bytes2({ month: 1, source: "codex", text: " ".repeat(12) });
    while (remaining >= minimum) {
      const group = groups.filter((m) => m.pool.length).sort((a, b) => a.taken / a.count - b.taken / b.count)[0];
      if (!group) break;
      take(group.pool.pop());
    }
    return digest2;
  }
  function project(label, raw) {
    const text2 = excerpt(raw);
    if (text2 && !privateLabel(label)) addProject(label, text2);
  }
  return { add, finish, project };
}
async function buildDigest(events, profile, seed, options2 = {}) {
  const samples = sampler(seed, options2);
  let year = options2.year;
  let builder;
  for await (const event of events) {
    const date4 = new Date(event.ts);
    year ??= date4.getFullYear();
    if (!options2.stats) builder ??= new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone);
    builder?.add(event);
    if (event.kind !== "prompt" || date4.getFullYear() !== year) continue;
    if (event.title) samples.add(date4.getMonth() + 1, event.source, event.title);
    if (event.text) samples.add(date4.getMonth() + 1, event.source, event.text, event.project);
  }
  if (builder && options2.coverage)
    for (const [source4, range2] of Object.entries(options2.coverage)) builder.setCoverage(source4, range2);
  const stats2 = options2.stats ?? (builder && derive(builder.result(), defaultPricing));
  const values = stats2 && statValues(stats2);
  return samples.finish(year ?? (/* @__PURE__ */ new Date()).getFullYear(), profile, canonicalStatKeys.filter((key2) => values?.get(key2)));
}
function mergeDigests(files) {
  const year = files[0].year;
  const samples = sampler(year);
  for (const file of files) {
    if (file.year !== year) throw new Error("Cannot merge different years");
    for (const s of file.samples) samples.add(s.month, s.source, s.text, s.project);
    for (const p of file.projects) for (const text2 of p.samples) samples.project(p.label, text2);
  }
  const available = new Set(files.flatMap((file) => file.available ?? []));
  return samples.finish(
    year,
    files.some((f) => f.profile === "web") ? "web" : "cli",
    canonicalStatKeys.filter((key2) => available.has(key2))
  );
}

// src/core/merge.ts
function mergeRecords(a, b, combine) {
  const result = /* @__PURE__ */ Object.create(null);
  for (const [key2, value] of Object.entries(a))
    result[key2] = Object.hasOwn(b, key2) ? combine(value, b[key2], key2) : structuredClone(value);
  for (const [key2, value] of Object.entries(b))
    if (!Object.hasOwn(a, key2)) result[key2] = structuredClone(value);
  return result;
}
function sumCounts(a, b) {
  const result = Object.assign(/* @__PURE__ */ Object.create(null), a);
  for (const key2 of Object.keys(b)) result[key2] = (result[key2] ?? 0) + b[key2];
  return result;
}
function sumTokens(a, b) {
  const result = { ...a };
  addTokens(result, b);
  return result;
}
var sumHours = (a, b) => a.map((n, i2) => n + b[i2]);
var union = (a, b) => [.../* @__PURE__ */ new Set([...a, ...b])].sort();
function mergeDay(a, b) {
  return {
    prompts: a.prompts + b.prompts,
    assistant: a.assistant + b.assistant,
    tools: a.tools + b.tools,
    interrupts: a.interrupts + b.interrupts,
    slots: (BigInt("0x" + a.slots) | BigInt("0x" + b.slots)).toString(16).padStart(24, "0"),
    minutes: a.minutes + b.minutes,
    sessions: union(a.sessions, b.sessions),
    tokens: sumTokens(a.tokens, b.tokens),
    bySource: sumCounts(a.bySource, b.bySource),
    midnightPrompt: a.midnightPrompt || b.midnightPrompt
  };
}
function mergeSession(a, b) {
  const project = [a.project, b.project].sort()[0];
  const recorded = (s) => s.activity?.reduce((sum, n) => sum + n, 0) ?? -1;
  const [trace] = [a, b].sort((x2, y) => y.minutes - x2.minutes || recorded(y) - recorded(x2) || (x2.start ?? "Z").localeCompare(y.start ?? "Z") || (y.elapsedMinutes ?? 0) - (x2.elapsedMinutes ?? 0) || String(x2.activity).localeCompare(String(y.activity)));
  return {
    source: a.source,
    first: Math.min(a.first, b.first),
    last: Math.max(a.last, b.last),
    prompts: Math.max(a.prompts, b.prompts),
    tools: Math.max(a.tools, b.tools),
    ...a.historyOnly && b.historyOnly && { historyOnly: true },
    ...(a.interrupts || b.interrupts) && { interrupts: Math.max(a.interrupts ?? 0, b.interrupts ?? 0) },
    ...trace.start && { start: trace.start },
    ...trace.activity && { activity: [...trace.activity] },
    ...trace.elapsedMinutes !== void 0 && { elapsedMinutes: trace.elapsedMinutes },
    minutes: Math.max(a.minutes, b.minutes),
    ...project !== void 0 && { project }
  };
}
function uniqueCommits(projects) {
  const seen = /* @__PURE__ */ new Set();
  for (const label of Object.keys(projects).sort()) {
    const p = projects[label];
    const commitKeys = p.commitKeys.filter((key2) => {
      if (seen.has(key2)) return false;
      seen.add(key2);
      return true;
    });
    if (commitKeys.length === p.commitKeys.length) continue;
    const ratio = commitKeys.length / p.commitKeys.length;
    const kept = { ...p, commitKeys };
    if (p.commitLines) kept.commitLines = Object.fromEntries(commitKeys.map((k) => [k, p.commitLines[k]]));
    for (const field of ["added", "deleted"])
      kept[field] = kept.commitLines ? commitKeys.reduce((n, k) => n + kept.commitLines[k][field], 0) : Math.round(p[field] * ratio);
    projects[label] = kept;
  }
}
function mergeProject(a, b) {
  const commitKeys = union(a.commitKeys, b.commitKeys);
  const exact = (!a.commitKeys.length || !!a.commitLines) && (!b.commitKeys.length || !!b.commitLines);
  const lines2 = exact && commitKeys.length ? mergeRecords(a.commitLines ?? {}, b.commitLines ?? {}, (x2, y) => ({
    added: Math.max(x2.added, y.added),
    deleted: Math.max(x2.deleted, y.deleted)
  })) : void 0;
  function total(field) {
    if (lines2) return commitKeys.reduce((sum, key2) => sum + lines2[key2][field], 0);
    return overlap ? Math.max(a[field], b[field]) : a[field] + b[field];
  }
  const overlap = commitKeys.length < a.commitKeys.length + b.commitKeys.length;
  return {
    sessions: union(a.sessions, b.sessions),
    days: union(a.days, b.days),
    commitKeys,
    prompts: a.prompts + b.prompts,
    tools: a.tools + b.tools,
    hours: sumHours(a.hours, b.hours),
    tokensByModel: mergeRecords(a.tokensByModel, b.tokensByModel, sumTokens),
    ...lines2 && { commitLines: lines2 },
    added: total("added"),
    deleted: total("deleted")
  };
}
function mergeCoverage(a, b) {
  const result = {
    from: a.from < b.from ? a.from : b.from,
    to: a.to > b.to ? a.to : b.to
  };
  const first = [a.transcriptFrom, b.transcriptFrom].sort()[0];
  if (first !== void 0) {
    result.transcriptFrom = first;
    const last = [a, b].filter((c) => c.transcriptFrom).map((c) => c.transcriptTo ?? c.to).sort().at(-1);
    if (last < result.to) result.transcriptTo = last;
  }
  return result;
}
function machineIds(files) {
  return [...new Set(files.flatMap((f) => f.machines ?? [f.machine]))].sort();
}
var overlapNote = "Overlapping sessions. Some totals may be doubled.";
function mergeStatsFiles(files) {
  if (!files.length) throw new Error("Expected at least one stats file");
  const seen = /* @__PURE__ */ new Set();
  const raws = files.filter(({ raw }) => {
    if (files.length === 1) return true;
    const content = JSON.stringify(raw);
    if (seen.has(content)) return false;
    seen.add(content);
    return true;
  }).map(({ raw, machine }) => ({
    ...raw,
    warnings: raw.warnings.map((message) => `[${machine}] ${message}`)
  }));
  const collisions = /* @__PURE__ */ new Set();
  const merged = raws.reduce((a, b) => {
    if (a.year !== b.year) throw new Error(`Cannot merge different years (${a.year} and ${b.year})`);
    return {
      year: a.year,
      timeZone: a.timeZone,
      days: mergeRecords(a.days, b.days, mergeDay),
      hours: sumHours(a.hours, b.hours),
      sessions: mergeRecords(a.sessions, b.sessions, (x2, y, key2) => {
        collisions.add(key2);
        return mergeSession(x2, y);
      }),
      projects: mergeRecords(a.projects, b.projects, mergeProject),
      models: mergeRecords(a.models, b.models, (x2, y) => ({
        ...sumTokens(x2, y),
        messages: x2.messages + y.messages
      })),
      tokensBySource: mergeRecords(
        a.tokensBySource,
        b.tokensBySource,
        (x2, y) => mergeRecords(x2, y, sumTokens)
      ),
      tools: sumCounts(a.tools, b.tools),
      phrases: sumCounts(a.phrases, b.phrases),
      coverage: mergeRecords(a.coverage, b.coverage, mergeCoverage),
      warnings: [...a.warnings, ...b.warnings]
    };
  });
  if (raws.length > 1) uniqueCommits(merged.projects);
  if (collisions.size || raws.some((r) => r.overlap)) merged.overlap = true;
  if (collisions.size)
    merged.warnings.push(`${collisions.size} sessions appear in more than one stats file; their per-day counts may be doubled`);
  if (raws.some((raw) => raw.timeZone !== merged.timeZone))
    merged.warnings.push(`Stats files use different time zones. Keeping ${merged.timeZone}`);
  return merged;
}
function merge(files) {
  if (!files.length) throw new Error("Expected at least one file");
  if (files.every((f) => f.kind === "yearwoven.digest")) return mergeDigests(files);
  if (files.every((f) => f.kind === "yearwoven.stats")) return mergeStatsFiles(files);
  throw new Error("Cannot merge stats and digests together");
}

// src/core/types.ts
var sourceIds = ["claude-code", "codex", "claude-web", "chatgpt"];

// src/core/yearbook.ts
var record2 = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var shape = (fields) => (v) => record2(v) && Object.entries(fields).every(([key2, valid2]) => valid2(v[key2]));
var optional = (check) => (v) => v === void 0 || check(v);
var list = (check, size) => (v) => Array.isArray(v) && (size === void 0 || v.length === size) && v.every(check);
var text = (v) => typeof v === "string";
var number2 = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
var counts = (v) => record2(v) && Object.values(v).every(number2);
var keys = (names, check) => shape(Object.fromEntries(names.map((k) => [k, check])));
var date3 = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
var dateOrEmpty = (v) => v === "" || date3(v);
var source3 = (v) => sourceIds.some((id) => id === v);
var range = shape({ from: date3, to: date3, transcriptFrom: optional(date3), transcriptTo: optional(date3) });
var coverage = (v) => record2(v) && Object.keys(v).every(source3) && Object.values(v).every(range);
var hour = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 24;
var tokens = keys(["input", "output", "cacheRead", "cacheWrite"], number2);
var tier = shape({ public: text, reveal: text });
var enrichment = shape({
  schemaVersion: (v) => v === 1,
  topics: list(shape({ category: text, label: text, match: list(text), count: optional(number2) })),
  categoryCounts: optional(counts),
  eras: list(shape({ from: date3, to: date3, label: tier })),
  rapidFire: list(shape({ stat: (v) => typeof v === "string" && statKeys.includes(v), line: tier })),
  title: optional(shape({ text, emoji: optional(text), why: tier })),
  growth: optional(tier),
  bigOne: optional(tier)
});
var stats = shape({
  activeHours: number2,
  activeDays: number2,
  currentStreak: number2,
  sessions: number2,
  agentRuns: number2,
  prompts: number2,
  toolCalls: number2,
  interrupts: number2,
  midnightDays: optional(number2),
  mcpToolCalls: optional(number2),
  longestStreak: shape({ days: number2, from: dateOrEmpty, to: dateOrEmpty }),
  daily: (v) => list(number2, 365)(v) || list(number2, 366)(v),
  hours: list(number2, 24),
  peakHours: list(hour, 2),
  months: list(number2, 12),
  coverage,
  biggestDay: shape({ date: dateOrEmpty, prompts: number2, activeMinutes: number2 }),
  longestSession: (v) => record2(v) && validTrace(v) && shape({ minutes: number2, prompts: number2, project: optional(text) })(v),
  bySource: keys(sourceIds, keys(["sessions", "agentRuns", "prompts", "share"], number2)),
  models: list(shape({ name: text, family: (v) => typeof v === "string" && (v === "other" || modelNames.has(v)), tokens, messages: number2 })),
  tokens: (v) => tokens(v) && shape({ total: number2 })(v),
  cost: shape({ usd: number2, byModel: counts, bySource: counts, byProject: counts, unpriced: list(text), asOf: dateOrEmpty }),
  toolCategories: keys(["edit", "read", "search", "shell", "web", "agent", "other"], number2),
  phrases: keys(phraseKeys, number2),
  projects: list(shape({
    label: text,
    sessions: number2,
    cliSessions: optional(number2),
    activeDays: number2,
    prompts: number2,
    commits: number2,
    added: number2,
    deleted: number2,
    peakHour: (v) => v === null || hour(v),
    costUsd: number2
  })),
  commits: keys(["count", "added", "deleted"], number2),
  growth: keys(["sessionMinutes", "autonomy", "interruptsPerSession"], shape({ early: number2, late: number2 })),
  badges: list(shape({
    id: (v) => typeof v === "string" && badgeNames.has(v),
    tier: optional((v) => v === 1 || v === 2 || v === 3),
    value: number2
  }))
});
var valid = shape({
  kind: (v) => v === "yearwoven.yearbook",
  schemaVersion: (v) => v === 1,
  meta: shape({
    year: (v) => typeof v === "number" && Number.isInteger(v) && v >= 1e3 && v <= 9999,
    generatedAt: text,
    sources: list(source3),
    machines: number2,
    tool: text,
    coverage,
    timeZone: text,
    overlap: optional((v) => typeof v === "boolean")
  }),
  stats,
  enrichment: optional(enrichment)
});
function parseYearbook(input) {
  if (!valid(input)) throw new Error("Expected a yearwoven.yearbook v1 file");
  const book = input;
  const badges = book.stats.badges.map((b) => ({ ...b, name: badgeNames.get(b.id) }));
  return { ...book, stats: { ...book.stats, badges } };
}

// src/cli/args.ts
var usage2 = `Usage:
  yearwoven  (collect, then build --open)
  yearwoven collect [--year 2026] [--out <file>] [--claude-dir <p>] [--codex-dir <p>] [--git-email <e>]\u2026 [--import <zip|json>]\u2026 [--no-git]
  yearwoven merge [--year 2026] <stats\u2026 | digests\u2026> [--out <file>]
  yearwoven digest [--no-git] [--profile cli|web] [--out <file>] [--year 2026] [--claude-dir <p>] [--codex-dir <p>] [--import <zip|json>]\u2026
  yearwoven apply [--year 2026] <enrichment.json> [--show-terms] [--stats <file>]\u2026 [--out <yearbook.json>] [--claude-dir <p>] [--codex-dir <p>] [--import <zip|json>]\u2026
  yearwoven build [--year 2026] [--yearbook <file> | --stats <file>[,<file>\u2026]\u2026] [--out <dir>] [--open] [--host 127.0.0.1] [--port 4173]
    Repeat --stats or separate files with commas. Defaults to this year's collect file (previous year in January).
    Writes ./yearwoven-out/index.html by default. Use --open to serve the folder and open a browser.`;
var UsageError = class extends Error {
};
var buildDefaults = { host: "127.0.0.1", port: 4173 };
var options = {
  collect: ["--year", "--out", "--claude-dir", "--codex-dir", "--git-email", "--import", "--no-git"],
  merge: ["--year", "--out"],
  digest: ["--no-git", "--profile", "--out", "--year", "--claude-dir", "--codex-dir", "--import"],
  apply: ["--year", "--show-terms", "--stats", "--out", "--claude-dir", "--codex-dir", "--import"],
  build: ["--year", "--yearbook", "--stats", "--out", "--open", "--host", "--port"]
};
function isCommand(name4) {
  return Object.hasOwn(options, name4);
}
function defaultYear(now = /* @__PURE__ */ new Date()) {
  if (now.getMonth() !== 0) return now.getFullYear();
  const year = now.getFullYear() - 1;
  console.error("January default: using the previous year (" + year + "). Override with --year.");
  return year;
}
function parseArgs(argv) {
  if (argv.includes("--help") || argv.includes("-h")) return { command: "help" };
  const [command = "collect", ...args] = argv;
  if (!isCommand(command)) throw new UsageError("Unknown command: " + command);
  const allowed = options[command];
  const files = [];
  const flags = /* @__PURE__ */ new Map();
  for (let i2 = 0; i2 < args.length; i2++) {
    const flag = args[i2];
    if (!flag.startsWith("-")) {
      files.push(flag);
      continue;
    }
    if (!allowed.includes(flag)) throw new UsageError("Unknown flag: " + flag);
    if (flags.has(flag) && flag !== "--git-email" && flag !== "--import" && flag !== "--stats")
      throw new UsageError("Duplicate flag: " + flag);
    if (flag === "--no-git" || flag === "--open" || flag === "--show-terms") {
      flags.set(flag, []);
      continue;
    }
    const value = args[++i2];
    if (!value || value.startsWith("-")) throw new UsageError("Missing value for " + flag);
    flags.set(flag, [...flags.get(flag) ?? [], value]);
  }
  if (command !== "merge" && command !== "apply" && files.length)
    throw new UsageError("Unexpected file for " + command);
  const get = (flag) => flags.get(flag)?.[0];
  const out = get("--out");
  const year = get("--year");
  if (year && !/^[1-9]\d{3}$/.test(year)) throw new UsageError("Expected a four-digit year");
  const imports = flags.get("--import") ?? [];
  const sources2 = {
    claudeDir: get("--claude-dir"),
    codexDir: get("--codex-dir")
  };
  const requested = year ? Number(year) : void 0;
  const stats2 = (flags.get("--stats") ?? []).flatMap((value) => value.split(","));
  if (stats2.includes("")) throw new UsageError("Expected a file for --stats");
  switch (command) {
    case "collect": {
      return {
        command,
        out,
        ...sources2,
        year: requested ?? defaultYear(),
        thenBuild: !argv.length,
        noGit: flags.has("--no-git"),
        gitEmails: flags.get("--git-email") ?? [],
        imports
      };
    }
    case "merge":
      if (!files.length) throw new UsageError("Expected at least one stats or digest file");
      return { command, year: requested, out, files };
    case "digest": {
      const profile = get("--profile") ?? "cli";
      if (profile !== "cli" && profile !== "web") throw new UsageError("Expected profile cli or web");
      return { command, out, ...sources2, year: requested ?? defaultYear(), profile, imports, noGit: flags.has("--no-git") };
    }
    case "apply":
      if (files.length !== 1) throw new UsageError("Expected one enrichment file");
      return {
        command,
        year: requested,
        out,
        showTerms: flags.has("--show-terms"),
        enrichment: files[0],
        stats: stats2,
        imports,
        ...sources2
      };
    case "build": {
      const yearbook = get("--yearbook");
      if (yearbook && stats2.length) throw new UsageError("Choose either --yearbook or --stats");
      const port = get("--port") ?? String(buildDefaults.port);
      if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
        throw new UsageError("Expected a port from 1 to 65535");
      return {
        command,
        year: requested,
        out,
        yearbook,
        stats: stats2,
        open: flags.has("--open"),
        host: get("--host") ?? buildDefaults.host,
        port: Number(port)
      };
    }
  }
}

// src/cli/merge.ts
import { readFile as readFile3 } from "node:fs/promises";

// src/cli/digest.ts
import { mkdir as mkdir2, open as open2 } from "node:fs/promises";
import { homedir as homedir5, userInfo } from "node:os";
import { dirname as dirname5, join as join4 } from "node:path";

// src/core/sources/git.ts
import { execFile } from "node:child_process";
import { realpath } from "node:fs/promises";
import { homedir as homedir3 } from "node:os";
import { basename as basename3, dirname as dirname3, resolve as resolve2 } from "node:path";
import { promisify } from "node:util";
var run = promisify(execFile);
async function git(args, maxBuffer = 64 * 1024 * 1024) {
  const { stdout } = await run("git", ["-c", "fetch.negotiationAlgorithm=noop", ...args], {
    maxBuffer,
    // Empty transport allowlist also covers Git versions predating GIT_NO_LAZY_FETCH.
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_ALLOW_PROTOCOL: "" }
  });
  return stdout.replace(/\r?\n$/, "");
}
function* commits(log, project) {
  let event;
  for (const line of log.split("\n")) {
    const header = /^([a-f0-9]{40,64})\t(\d+)$/.exec(line);
    if (header) {
      if (event) yield event;
      const key2 = header[1].slice(0, 12);
      event = {
        source: "claude-code",
        kind: "commit",
        sessionKey: "git:" + key2,
        ts: Number(header[2]) * 1e3,
        project,
        commit: { key: key2, added: 0, deleted: 0 }
      };
      continue;
    }
    const counts2 = /^(\d+)\t(\d+)\t/.exec(line);
    if (counts2 && event?.commit) {
      event.commit.added += Number(counts2[1]);
      event.commit.deleted += Number(counts2[2]);
    }
  }
  if (event) yield event;
}
async function resolveProjectRoots(cwds, labels) {
  const repos = /* @__PURE__ */ new Map();
  let skipped = 0;
  for (const cwd of new Set(cwds.map((path) => resolve2(path)))) {
    try {
      const revParse = (flag) => git(["-C", cwd, "rev-parse", "--path-format=absolute", flag]);
      const common2 = await realpath(await revParse("--git-common-dir"));
      let label = repos.get(common2);
      if (!label) {
        let root = dirname3(common2);
        if (basename3(common2) !== ".git") {
          root = await revParse("--is-bare-repository") === "true" ? common2 : await revParse("--show-toplevel");
        }
        label = projectLabel(root, homedir3(), labels);
        repos.set(common2, label);
      }
      labels.set(cwd, label);
    } catch {
      skipped++;
    }
  }
  return { repos, skipped };
}
async function* gitEvents(locations, emails, opts) {
  const roots = Array.isArray(locations) ? await resolveProjectRoots(locations, opts.labels) : locations;
  if (!roots.repos.size && !roots.skipped) return;
  const authors = new Set(emails.map((email) => email.trim()).filter(Boolean));
  try {
    const email = (await git(["config", "--global", "user.email"])).trim();
    if (email) authors.add(email);
  } catch (error) {
    if (error.code === "ENOENT") {
      opts.onWarn("Git unavailable, skipping commits");
      return;
    }
  }
  const start = Date.UTC(opts.year - 1, 11, 31);
  const end = Date.UTC(opts.year + 1, 0, 2);
  const args = [
    "log",
    "--branches",
    "--no-merges",
    "--since=" + (opts.year - 1) + "-01-01T00:00:00Z",
    "--fixed-strings",
    "--pretty=%H%x09%at"
  ];
  let skipped = roots.skipped;
  let oversized = 0, partial = 0;
  let configured = authors.size > 0;
  for (const [common2, label] of roots.repos) {
    let log;
    try {
      const dir = ["--git-dir", common2];
      async function config(...query) {
        try {
          return await git([...dir, "config", ...query]);
        } catch (error) {
          if (error instanceof Error && "code" in error && error.code === 1) return "";
          throw error;
        }
      }
      const local = new Set(authors);
      const email = (await config("user.email")).trim();
      if (email) local.add(email);
      if (!local.size) {
        skipped++;
        continue;
      }
      configured = true;
      const promisor = await config("--name-only", "--get-regexp", "^(remote\\..*\\.promisor|extensions\\.partialclone)$");
      log = await git([
        ...dir,
        ...args,
        ...Array.from(local, (e) => "--author=<" + e + ">"),
        ...promisor ? [] : ["--numstat"]
      ], opts.logMaxBuffer);
      if (promisor) partial++;
    } catch (error) {
      if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") oversized++;
      else skipped++;
      continue;
    }
    for (const event of commits(log, label)) {
      if (event.ts >= start && event.ts < end) yield event;
    }
  }
  if (!configured) {
    opts.onWarn("No Git email configured, skipping commits");
    return;
  }
  if (partial) opts.onWarn("Line counts omitted for partial clones: " + partial);
  if (oversized) opts.onWarn(oversized + " repos skipped: git output too large");
  if (skipped) opts.onWarn("Skipped Git locations: " + skipped);
}

// src/cli/paths.ts
import { mkdir } from "node:fs/promises";
import { homedir as homedir4 } from "node:os";
import { dirname as dirname4, join as join3 } from "node:path";
function outputDir(year) {
  return join3(homedir4(), "yearwoven", String(year));
}
function collectPath(year, machine = machineId()) {
  return join3(outputDir(year), `stats.${machine}.json`);
}
async function saveStats(raw, out, command, machines) {
  const file = createStatsFile(raw, "yearwoven", machines);
  const path = out ?? (command === "collect" ? collectPath(raw.year, file.machine) : join3(outputDir(raw.year), "stats.json"));
  await mkdir(dirname4(path), { recursive: true, mode: 448 });
  await writeStatsFile(path, file);
  return path;
}

// src/cli/digest.ts
async function identities() {
  const redact = [userInfo().username];
  for (const key2 of ["user.name", "user.email"]) {
    try {
      const stdout = await git(["config", "--get-all", key2]);
      redact.push(...stdout.trim().split(/\r?\n/));
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === 1))
        console.error("Could not read Git " + key2 + " for redaction");
    }
  }
  return redact;
}
async function saveDigest(file, out) {
  const path = out ?? join4(outputDir(file.year), "digest.json");
  await mkdir2(dirname5(path), { recursive: true, mode: 448 });
  const json = JSON.stringify(file) + "\n";
  const handle = await open2(path, "w", 384);
  try {
    await handle.chmod(384);
    await handle.writeFile(json);
  } finally {
    await handle.close();
  }
  console.error(`${path} (${Buffer.byteLength(json)} bytes, ${file.samples.length} samples)`);
  console.error("Review this file before giving it to an AI \u2014 it contains short excerpts of your prompts.");
}
async function digest({
  year,
  profile,
  out,
  imports,
  noGit,
  claudeDir = join4(homedir5(), ".claude"),
  codexDir = join4(homedir5(), ".codex")
}) {
  const labels = /* @__PURE__ */ new Map();
  const roots = noGit ? void 0 : await resolveProjectRoots([...await claudeCodeCwds(claudeDir), ...await codexCwds(codexDir, year)], labels);
  let warnings = 0;
  const coverage2 = {};
  const opts = (source4) => ({
    year,
    labels,
    includeText: true,
    onWarn: () => warnings++,
    onCoverage: (range2) => {
      coverage2[source4] = range2;
    }
  });
  async function* events() {
    yield* claudeCodeEvents(claudeDir, opts("claude-code"));
    yield* codexEvents(codexDir, opts("codex"));
    yield* importEvents(imports, opts);
    if (roots) yield* gitEvents(roots, [], opts("claude-code"));
  }
  const file = await buildDigest(events(), profile, year, { year, coverage: coverage2, redact: await identities() });
  if (warnings) console.error("Source warnings: " + warnings);
  await saveDigest(file, out);
}

// src/cli/merge.ts
async function readInput(path) {
  try {
    return JSON.parse(await readFile3(path, "utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in ${path}`, { cause: error });
    throw error;
  }
}
async function readStatsInput(path) {
  return parseStatsFile(await readInput(path));
}
function record3(value) {
  return !!value && typeof value === "object";
}
function isDigest(f) {
  return record3(f) && f.kind === "yearwoven.digest" && f.schemaVersion === 1 && Number.isInteger(f.year) && (f.profile === "cli" || f.profile === "web") && Array.isArray(f.statKeys) && f.statKeys.every((k) => typeof k === "string") && (f.available === void 0 || Array.isArray(f.available) && f.available.every((k) => typeof k === "string")) && Array.isArray(f.samples) && f.samples.every((s) => record3(s) && typeof s.month === "number" && Number.isInteger(s.month) && s.month >= 1 && s.month <= 12 && typeof s.source === "string" && sourceIds.some((id) => id === s.source) && typeof s.text === "string" && (s.project === void 0 || typeof s.project === "string")) && Array.isArray(f.projects) && f.projects.every((p) => record3(p) && typeof p.label === "string" && Array.isArray(p.samples) && p.samples.every((t) => typeof t === "string"));
}
async function readMergeInput(path) {
  const file = await readInput(path);
  if (!record3(file) || file.kind !== "yearwoven.digest") return parseStatsFile(file);
  if (!isDigest(file)) throw new Error("Invalid digest file " + path);
  return file;
}
async function merge2(args) {
  const files = await Promise.all(args.files.map(readMergeInput));
  const raw = merge(files);
  if (args.year && args.year !== raw.year) throw new Error("Input year does not match --year");
  if ("kind" in raw) return saveDigest(raw, args.out);
  await saveStats(raw, args.out, "merge", machineIds(files.filter((f) => f.kind === "yearwoven.stats")));
  if (raw.overlap) console.error(overlapNote);
  const { sessions, agentRuns } = countSessions(raw);
  console.error(`Files merged: ${files.length}
Sessions: ${sessions}
Agent runs: ${agentRuns}
Warnings: ${raw.warnings.length}`);
}

// src/cli/serve.ts
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createReadStream as createReadStream3 } from "node:fs";
import { realpath as realpath2, stat as stat2 } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, join as join5, relative, sep } from "node:path";
import { pipeline } from "node:stream/promises";
var types = {
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".json": "application/json",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2"
};
var headers = {
  "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store"
};
async function sendFile(root, url2, head, res) {
  const missing = () => res.writeHead(404, headers).end();
  try {
    const path = decodeURIComponent(url2.split("?")[0]);
    if (!path.startsWith("/") || path.startsWith("//") || /[\\:\0]/.test(path) || path.split("/").includes(".."))
      return missing();
    const file = await realpath2(join5(root, path === "/" ? "index.html" : path.slice(1)));
    const local = relative(root, file);
    if (local === ".." || local.startsWith(".." + sep) || isAbsolute(local)) return missing();
    const info = await stat2(file);
    if (!info.isFile()) return missing();
    res.writeHead(200, {
      ...headers,
      "Content-Type": types[extname(file).toLowerCase()] ?? "application/octet-stream",
      "Content-Length": info.size
    });
    if (head) res.end();
    else await pipeline(createReadStream3(file), res);
  } catch (error) {
    if (!res.headersSent) missing();
    else res.destroy();
    if (process.env.YEARWOVEN_DEBUG === "1") console.error(error);
  }
}
async function serve(out, host = buildDefaults.host, port = buildDefaults.port) {
  const root = await realpath2(out);
  const server = createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { ...headers, Allow: "GET, HEAD" }).end();
      return;
    }
    void sendFile(root, req.url ?? "", req.method === "HEAD", res);
  });
  for (let candidate2 = port; ; candidate2++) {
    try {
      server.listen(candidate2, host);
      await once(server, "listening");
      break;
    } catch (error) {
      if (error.code !== "EADDRINUSE" || candidate2 >= Math.min(port + 20, 65535))
        throw error;
    }
  }
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected a TCP listener");
  return { server, port: address.port, address: address.address };
}
function openBrowser(url2) {
  const warn = () => console.error("Could not open a browser. Open the URL above manually.");
  try {
    const child = process.platform === "win32" ? spawn("cmd.exe", ["/c", "start", "", url2], { stdio: "ignore" }) : spawn(process.platform === "darwin" ? "open" : "xdg-open", [url2], { stdio: "ignore" });
    child.once("error", warn);
    child.once("exit", (code) => {
      if (code !== 0) warn();
    });
    child.unref();
  } catch {
    warn();
  }
}
async function openStory(out, host = buildDefaults.host, requested = buildDefaults.port) {
  const { server, port, address } = await serve(out, host, requested);
  process.once("SIGINT", () => {
    server.close();
    server.closeAllConnections();
  });
  const network = address === "0.0.0.0" || address === "::";
  const name4 = network ? "localhost" : address.includes(":") ? `[${address}]` : address;
  const url2 = `http://${name4}:${port}`;
  console.log(url2);
  console.error(`Viewer running (PID ${process.pid}). Stop it with: kill ${process.pid}`);
  if (network) console.error("The folder is reachable on your network.");
  if (network || address.startsWith("127.") || address === "::1") openBrowser(url2);
}

// src/cli/build.ts
async function readYearbook(path) {
  const text2 = await readFile4(path, "utf8");
  let book;
  try {
    book = JSON.parse(text2);
  } catch (error) {
    throw new Error(`Invalid JSON in ${path}`, { cause: error });
  }
  return parseYearbook(book);
}
async function loadStats(paths, year) {
  if (!paths.length) {
    paths = [collectPath(year ?? defaultYear())];
    console.error("Using default stats file: " + paths[0]);
  }
  const files = await Promise.all(paths.map(readStatsInput));
  const raw = mergeStatsFiles(files);
  if (year && year !== raw.year) throw new Error("Stats year does not match --year");
  if (raw.overlap) console.error(overlapNote);
  const stats2 = derive(raw, defaultPricing);
  const sources2 = Object.keys(stats2.coverage);
  const machines = machineIds(files).length;
  const book = {
    kind: "yearwoven.yearbook",
    schemaVersion: 1,
    stats: stats2,
    meta: {
      year: raw.year,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      sources: sources2,
      machines,
      ...raw.overlap && { overlap: true },
      tool: "yearwoven",
      coverage: stats2.coverage,
      timeZone: raw.timeZone
    }
  };
  return { book: parseYearbook(book), sessions: raw.sessions };
}
async function render(book) {
  const viewer = import.meta.url.endsWith("/build.ts") ? new URL("../../dist/viewer.html", import.meta.url) : new URL("./viewer.html", import.meta.url);
  let template;
  try {
    template = await readFile4(viewer, "utf8");
  } catch (error) {
    if (error.code === "ENOENT")
      throw new Error("Missing viewer.html. Please run pnpm build", { cause: error });
    throw error;
  }
  const json = JSON.stringify(book).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029").replaceAll("__YEARBOOK__", "\\u005f_YEARBOOK__");
  const html = template.replace("__YEARBOOK__", () => json);
  if (html === template || html.includes("__YEARBOOK__"))
    throw new Error("Expected exactly one __YEARBOOK__ placeholder in viewer.html. Please run pnpm build");
  return html;
}
async function build({ stats: stats2, year, yearbook, out = "./yearwoven-out", open: open4, host, port }) {
  const book = yearbook ? await readYearbook(yearbook) : (await loadStats(stats2, year)).book;
  if (year && book.meta.year !== year) throw new Error("Yearbook year does not match --year");
  const html = await render(book);
  const path = join6(out, "index.html");
  await mkdir3(out, { recursive: true, mode: 448 });
  if (process.platform !== "win32") await chmod(out, 448);
  await writePrivate(path, html);
  console.error("Wrote " + path);
  console.error("This folder contains personal stats. Don't share it. Share the PNGs instead.");
  if (open4) await openStory(out, host, port);
}

// src/cli/apply.ts
async function readEnrichment(path) {
  const file = await open3(path, "r");
  try {
    const bytes3 = Buffer.alloc(enrichmentLimit + 1);
    let size = 0;
    while (size < bytes3.length) {
      const { bytesRead } = await file.read(bytes3, size, bytes3.length - size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > enrichmentLimit) throw new Error("Enrichment exceeds 256 KB");
    return bytes3.toString("utf8", 0, size);
  } finally {
    await file.close();
  }
}
function hint(reason) {
  if (reason === "truncated") return "shorten the Reveal label to 48 characters";
  if (reason === "invalid category") return "remove braces and numbers from the category";
  if (reason === "sensitive category") return "use Personal or omit this topic";
  if (reason === "counted locally") return "remove count and supply only keywords";
  if (reason === "duplicate stat") return "choose a different available stat";
  if (reason.includes("stat") || reason.includes("placeholder")) return "use an available {statKey} matching the declared stat";
  if (reason.includes("keyword")) return "supply 1\u201312 keywords of 3\u201348 characters";
  if (reason.includes("era") || reason.includes("year")) return "use non-overlapping ISO dates in the digest year";
  if (reason.startsWith("ignored")) return "reduce the list to the indicated limit";
  if (reason.startsWith("expected")) return "match the field type and limits in ENRICHMENT.md";
  return "use broader public wording without identifiers";
}
async function apply({
  enrichment: enrichment2,
  year: requested,
  showTerms,
  stats: stats2,
  out,
  imports,
  claudeDir = join7(homedir6(), ".claude"),
  codexDir = join7(homedir6(), ".codex")
}) {
  const raw = await readEnrichment(enrichment2);
  const { book, sessions } = await loadStats(stats2, requested);
  const { year } = book.meta;
  const paths = /* @__PURE__ */ new Map();
  const { value, dropped, totals } = parseEnrichment(raw, year, paths);
  const guard = { projectLabels: [], extraTerms: await identities() };
  const terms = /* @__PURE__ */ new Map();
  const guarded = applyEnrichment(book.stats, value, guard, dropped, paths, !showTerms ? void 0 : (path2, term) => terms.set(path2, guard.extraTerms.includes(term) ? "[your git identity]" : term.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ")));
  let warnings = 0;
  const opts = {
    year,
    includeText: true,
    labels: /* @__PURE__ */ new Map(),
    onWarn: () => warnings++,
    onCoverage: () => {
    }
  };
  async function* localEvents() {
    yield* claudeCodeEvents(claudeDir, opts);
    yield* codexEvents(codexDir, opts);
    yield* importEvents(imports, () => opts);
  }
  async function* events() {
    for await (const event of localEvents()) {
      const session = sessions[event.sessionKey];
      if (session?.prompts && session.source === event.source && session.first <= event.ts && event.ts <= session.last)
        yield event;
    }
  }
  book.enrichment = await countTopics(guarded, events());
  const path = out ?? join7(dirname6(stats2[0] ?? collectPath(year)), "yearbook.json");
  await mkdir4(dirname6(path), { recursive: true, mode: 448 });
  const file = await open3(path, "w", 384);
  try {
    await file.chmod(384);
    await file.writeFile(JSON.stringify(book) + "\n");
  } finally {
    await file.close();
  }
  if (warnings) console.error("Source warnings: " + warnings);
  for (const { path: path2, reason } of dropped) {
    const term = terms.get(path2);
    const detail = reason === "project" ? "public line matches project label" : reason === "topic" ? "public line matches private term" : reason;
    const action = reason === "truncated" ? "Adjusted" : "Dropped";
    console.error(`${action} ${path2}: ${detail}${term ? " '" + term + "'" : ""}. Hint: ${hint(reason)}`);
  }
  const { topics, eras, rapidFire } = guarded;
  const broad = rapidFire.filter((f) => f.line.public).length;
  const fallbacks = ["title", "bigOne", "growth"].filter((key2) => !guarded[key2] || dropped.some((d) => d.path.startsWith(key2 + ".")));
  console.error(`Topics kept ${topics.length}/${totals.topics}. Eras kept ${eras.length}/${totals.eras}.`);
  if (topics.length) console.error("Topic matches: " + book.enrichment.topics.map((t) => t.count).join(", "));
  console.error(`Rapid-fire: ${broad} public, ${rapidFire.length - broad} reveal-only, ${totals.rapidFire - rapidFire.length} dropped`);
  console.error("Fallbacks: " + (fallbacks.join(", ") || "none"));
  console.error("Wrote " + path);
  console.error("yearwoven build --yearbook " + (/^[\w./-]+$/.test(path) ? path : JSON.stringify(path)) + " --open");
}

// src/cli/collect.ts
import { readFile as readFile5 } from "node:fs/promises";
import { homedir as homedir7 } from "node:os";
import { join as join8 } from "node:path";
async function needsCleanupTip(dir, builder) {
  try {
    const settings = JSON.parse(await readFile5(join8(dir, "settings.json"), "utf8"));
    return !(settings && typeof settings === "object" && "cleanupPeriodDays" in settings && typeof settings.cleanupPeriodDays === "number" && settings.cleanupPeriodDays > 365);
  } catch (error) {
    if (error.code !== "ENOENT") builder.warn("Could not read Claude Code settings");
    return true;
  }
}
async function collect(args) {
  const { year } = args;
  const claudeDir = args.claudeDir ?? join8(homedir7(), ".claude");
  const codexDir = args.codexDir ?? join8(homedir7(), ".codex");
  const builder = new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone);
  const labels = /* @__PURE__ */ new Map();
  const roots = args.noGit ? void 0 : await resolveProjectRoots([
    ...await claudeCodeCwds(claudeDir),
    ...await codexCwds(codexDir, year)
  ], labels);
  const options2 = (source4) => ({
    year,
    labels,
    onWarn: (message) => builder.warn(message),
    onCoverage: (coverage2) => builder.setCoverage(source4, coverage2),
    onProgress: (files) => console.error(`${source4}: ${files} files`)
  });
  for await (const event of claudeCodeEvents(claudeDir, options2("claude-code"))) builder.add(event);
  for await (const event of codexEvents(codexDir, options2("codex"))) builder.add(event);
  for await (const event of importEvents(args.imports, options2)) builder.add(event);
  if (roots) {
    for await (const event of gitEvents(roots, args.gitEmails, options2("claude-code"))) builder.add(event);
  }
  const raw = builder.result();
  const tip = raw.coverage["claude-code"] && await needsCleanupTip(claudeDir, builder);
  const path = await saveStats(raw, args.out, "collect");
  const sources2 = Object.entries(raw.coverage);
  console.error("Sources: " + sources2.length);
  for (const [source4, dates] of sources2) {
    const transcript2 = dates.transcriptFrom ? ` (transcripts from ${dates.transcriptFrom})` : "";
    console.error(`${source4}: ${dates.from} to ${dates.to}${transcript2}`);
  }
  const { sessions, agentRuns } = countSessions(raw);
  console.error("Sessions: " + sessions);
  console.error("Agent runs: " + agentRuns);
  console.error("Commits: " + Object.values(raw.projects).reduce((sum, p) => sum + p.commitKeys.length, 0));
  console.error("Warnings: " + raw.warnings.length);
  if (tip) console.error("Tip: Raise cleanupPeriodDays above 365 in Claude Code settings to keep a full year of transcripts.");
  return path;
}

// src/cli/index.ts
async function main(argv) {
  const args = parseArgs(argv);
  switch (args.command) {
    case "help":
      console.log(usage2);
      return 0;
    case "collect": {
      const path = await collect(args);
      if (args.thenBuild) await build({ ...buildDefaults, stats: [path], open: true });
      return 0;
    }
    case "build":
      await build(args);
      return 0;
    case "digest":
      await digest(args);
      return 0;
    case "merge":
      await merge2(args);
      return 0;
    case "apply":
      await apply(args);
      return 0;
  }
}
try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  if (error instanceof UsageError) {
    console.error(error.message + "\n" + usage2);
    process.exitCode = 2;
  } else {
    const message = error instanceof Error ? error.message : String(error);
    console.error(process.env.YEARWOVEN_DEBUG === "1" ? error : "yearwoven: " + message.replace(/[\r\n]+/g, " "));
    process.exitCode = 1;
  }
}
