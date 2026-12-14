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

## Fonts

[Bricolage Grotesque](src/viewer/fonts/bricolage/OFL.txt) and
[Geist Mono](src/viewer/fonts/geist/OFL.txt) ship under the SIL Open Font
License 1.1. The linked notices include the copyright holders and full license
texts. The viewer embeds both notices.
*/

// src/cli/apply.ts
import { mkdir as mkdir4, open as open3 } from "node:fs/promises";
import { homedir as homedir6 } from "node:os";
import { dirname as dirname7, join as join7 } from "node:path";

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
function rapidLines(s, transcripts3) {
  const months = s.months.filter(Boolean).length;
  const lines2 = [
    { stat: "thanks", line: s.phrases.thanks && `You said thanks ${number(s.phrases.thanks)} times.` },
    { stat: "interrupts", line: transcripts3 && s.interrupts && `${number(s.interrupts)} changes of course.` },
    { stat: "toolCalls", line: transcripts3 && s.toolCalls && `${number(s.toolCalls)} tool calls.` },
    { stat: "prompts", line: s.prompts && `${number(s.prompts)} prompts sent.` },
    { stat: "sessions", line: s.sessions && `${number(s.sessions)} conversations started.` },
    { stat: "longestStreak", line: s.longestStreak.days && `${number(s.longestStreak.days)} ${s.longestStreak.days === 1 ? "day" : "days"} in a row.` },
    { stat: "months", line: months && `${months} ${months === 1 ? "month" : "months"} with activity.` },
    { stat: "hours", line: s.hours.some(Boolean) && `You sent prompts in ${s.hours.filter(Boolean).length} of the 24 hours.` },
    { stat: "commits", line: s.commits.count && copy.commits(s.commits.count) },
    { stat: "average", line: s.prompts && s.activeDays && `${number(s.prompts / s.activeDays)} prompts per active day.` }
  ];
  return lines2.filter((item) => typeof item.line === "string");
}
function rapidKicker(stat4) {
  switch (stat4) {
    case "thanks":
      return "Your AI felt very appreciated.";
    case "interrupts":
      return "A little \u201Cwait, actually\u2026\u201D goes a long way.";
    case "toolCalls":
      return "Your toolbox got a workout.";
    case "prompts":
      return "That send key earned a holiday.";
    case "sessions":
      return "Every chat started with a blank page.";
    case "longestStreak":
      return "You kept the conversation going.";
    case "months":
      return "One page of the calendar at a time.";
    case "hours":
      return "A little tour of the clock.";
    case "commits":
      return "Little snapshots of work in progress.";
    default:
      return "One more detail in the weave.";
  }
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
var sourceNames = { "claude-code": "Claude Code", codex: "Codex" };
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
  share: (source5, share) => sourceNames[source5] + " " + Math.round(share * 100) + "%",
  moveLabel: (category) => moves.get(category) ?? "other tools",
  months: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
  weekdays: "Sun Mon Tue Wed Thu Fri Sat".split(" "),
  hour: (h) => clockHour(h) + ":00",
  emoji: "\u2728",
  model: (family) => modelNames.get(family) ?? "Other",
  category: "Other interests",
  mcp: "MCP tool",
  era: (i) => `Chapter ${number(i + 1)}`,
  localTopics: "Topics counted on this machine's data",
  coverage: (from, to, claude) => `Detailed data: ${date.format(new Date(from))} \u2013 ${date.format(new Date(to))}` + (claude ? " (Claude Code keeps 30 days)" : ""),
  projectCoverage: "Project costs only cover detailed transcripts (Claude Code keeps 30 days by default)",
  projectEstimate: "\u2248 includes estimates from daily usage",
  year: (year) => new Intl.NumberFormat("en-US", { useGrouping: false }).format(year),
  sessions: (n) => `${number(n)} ${n === 1 ? "session" : "sessions"}`,
  days: (n) => `${number(n)} active ${n === 1 ? "day" : "days"}`,
  streak: (n) => `${number(n)}-day streak`,
  hours: (n) => n < 0.5 ? "Under an hour" : `About ${number(Math.round(n))} ${Math.round(n) === 1 ? "hour" : "hours"}`,
  peak: ([start, end]) => `${clockHour(start)}:00\u2013${clockHour(end)}:00`,
  move: (category, count4) => `Most-used move: ${moves.get(category) ?? "other tools"} \xB7 ${number(count4)} ${count4 === 1 ? "time" : "times"}`,
  projects: (n) => `${number(n)} ${n === 1 ? "project" : "projects"}`,
  commits: (n) => `${number(n)} ${n === 1 ? "commit" : "commits"}`,
  biggest: (d) => {
    const when = date.format(new Date(d.date));
    const prompts = number(d.prompts) + (d.prompts === 1 ? " prompt" : " prompts");
    return when === "Jan 1" ? `You opened the year with ${prompts} on Jan 1` : `${prompts} on ${when}`;
  },
  session: (minutes, lowerBound = false) => {
    const total = Math.round(minutes);
    const h = Math.floor(total / 60), m = total % 60;
    const parts = [h && number(h) + (h === 1 ? " hour" : " hours"), m && number(m) + (m === 1 ? " minute" : " minutes")];
    return `Your longest session: ${lowerBound && total ? "at least " : ""}${parts.filter(Boolean).join(" ") || "under a minute"}.`;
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
function interpolate(line, values, stat4) {
  if (new RegExp("\\p{N}", "u").test(line)) return "";
  let used = false;
  let valid2 = true;
  const text2 = line.replace(/\{([^{}]+)\}/g, (_, key2) => {
    const name3 = key2 === "stat" && stat4 ? stat4 : key2;
    const value = values.get(name3);
    if (value === void 0 || stat4 !== void 0 && stat4 !== name3) {
      valid2 = false;
      return "";
    }
    used = true;
    return number(value);
  });
  return valid2 && (stat4 === void 0 || used) && !/[{}]/.test(text2) ? text2 : "";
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
function mentions(text2, terms) {
  return !!matchingTerm(forms(fold(text2)), terms, true);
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
  const prose = text2.split("```").filter((_, i) => i % 2 === 0).join(" ");
  const hits = {};
  for (const key2 of phraseKeys) {
    const count4 = prose.match(patterns[key2])?.length;
    if (count4) hits[key2] = count4;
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
  "tokens.total": (s) => s.tokens.total,
  "longestSession.minutes": (s) => s.longestSession.minutes
};
for (const key2 of phraseKeys) basic[key2] = (s) => s.phrases[key2];
var transcript = {
  interrupts: (s) => s.interrupts,
  toolCalls: (s) => s.toolCalls,
  activeHours: (s) => s.activeHours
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
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted && ch === "\\") i++;
    else if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "{" || ch === "[")) {
      if (++depth > 16) throw new Error("Enrichment exceeds maximum depth of 16");
    } else if (!quoted && (ch === "}" || ch === "]") && --depth === 0) {
      try {
        const data = JSON.parse(raw.slice(start, i + 1));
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
function shorten(label, max) {
  const prefix = [...label].slice(0, max).join("");
  const end = prefix.lastIndexOf(" ");
  return (end > 0 ? prefix.slice(0, end) : [...prefix].slice(0, max - 1).join("")) + "\u2026";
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
  function text2(input, path, max, min = 1, truncate = false) {
    if (typeof input !== "string") return drop(path, "expected text");
    const clean = cleanText(input);
    const length = [...clean].length;
    if (length > max && truncate) {
      drop(path, "truncated");
      return shorten(clean, max);
    }
    if (length < min || length > max) return drop(path, `expected ${min}\u2013${max} characters`);
    return clean;
  }
  function line(input, path, max, stat4, truncate = false) {
    const clean = text2(input, path, max, 1, truncate);
    if (!clean) return;
    const keys2 = [...clean.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);
    if (keys2.some((key2) => !statKeys.includes(key2))) return drop(path, "unknown stat key");
    if (stat4 && (!keys2.length || keys2.some((key2) => key2 !== stat4))) return drop(path, "expected placeholder for declared stat");
    const rest = clean.replace(/\{[^{}]+\}/g, "");
    if (/[{}]/.test(rest)) return drop(path, "invalid placeholder");
    if (new RegExp("\\p{N}", "u").test(rest)) return drop(path, "digits outside placeholders");
    return clean;
  }
  function tier2(input, path, max = 140, stat4) {
    if (!record(input)) return drop(path, "expected public and reveal lines");
    const broad = line(input.public, path + ".public", max, stat4);
    const reveal = line(input.reveal, path + ".reveal", max, stat4, max === 48);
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
    list2.slice(0, cap).forEach((item, i) => {
      const path = key2 + "[" + i + "]";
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
    keywords.slice(0, 12).forEach((entry, i) => {
      const word = text2(entry, path + ".match[" + i + "]", 48, 3);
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
  items("rapidFire", 6, ({ stat: stat4, line: line2 }, path) => {
    if (typeof stat4 !== "string" || !statKeys.includes(stat4)) return drop(path + ".stat", "unknown stat key");
    const lines2 = tier2(line2, path + ".line", 140, stat4);
    if (lines2) add(value.rapidFire, { stat: stat4, line: lines2 }, path);
  });
  const title = data.title;
  if (record(title)) {
    const name3 = line(title.text, "title.text", 40);
    const why = tier2(title.why, "title.why");
    if (name3 && why) {
      value.title = { text: name3, why };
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
  const topics = e.topics.map((topic, i) => {
    const path = (paths?.get(topic) ?? `topics[${i}]`) + ".category";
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
  e.eras.forEach((era, i) => {
    const path = paths?.get(era) ?? `eras[${i}]`;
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
    for (let i = 1; i < eras.length; i++) {
      const previous = eras[i - 1];
      const until = Date.parse(eras[i].from) - 864e5;
      if (until - Date.parse(previous.to) <= 7 * 864e5)
        previous.to = new Date(until).toISOString().slice(0, 10);
    }
  }
  const rapidFire = [];
  const seen = /* @__PURE__ */ new Set();
  e.rapidFire.forEach((fact, i) => {
    const path = paths?.get(fact) ?? `rapidFire[${i}]`;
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
  for (let i = 2; used.has(label); i++) label = base + "\xB7" + i;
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
function* assistantEvents(base, message, messages, tools) {
  const messageKey = name(message.id);
  if (messageKey && !messages.has(messageKey)) {
    messages.add(messageKey);
    const usage3 = message.usage;
    const model = name(message.model);
    let tokens2;
    if (isRow(usage3)) {
      tokens2 = {
        input: count(usage3.input_tokens),
        output: count(usage3.output_tokens),
        cacheWrite: count(usage3.cache_creation_input_tokens),
        cacheRead: count(usage3.cache_read_input_tokens)
      };
      const hour2 = isRow(usage3.cache_creation) ? count(usage3.cache_creation.ephemeral_1h_input_tokens) : 0;
      if (hour2) tokens2.cacheWrite1h = Math.min(hour2, tokens2.cacheWrite);
      if (model?.toLowerCase() === "claude-haiku-5-5" && tokens2.input + tokens2.cacheRead + tokens2.cacheWrite > 1e5)
        tokens2.longContext = { ...tokens2 };
    }
    yield { ...base, kind: "assistant", messageKey, model, tokens: tokens2 };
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
    for (let i = 0; i < calls; i++) yield { ...base, kind: "tool", tool: "other" };
  }
}
async function* claudeCodeEvents(claudeDir, opts) {
  const clock = localClock(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const home = basename(claudeDir) === ".claude" ? dirname(claudeDir) : homedir();
  const transcriptSessions = /* @__PURE__ */ new Set();
  const messages = /* @__PURE__ */ new Set();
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
      for (const event of assistantEvents(base, message, messages, tools)) {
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
    const bytes2 = Buffer.alloc(Math.min(size, 8192));
    const { bytesRead } = await file.read(bytes2, 0, bytes2.length, size - bytes2.length);
    const line = bytes2.toString("utf8", 0, bytesRead).trimEnd().split("\n").at(-1);
    if (!line || bytesRead !== bytes2.length) return true;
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
      if (!pattern.test(event.text ?? "")) continue;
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

// src/cli/build.ts
import { chmod, mkdir as mkdir3, readFile as readFile4, realpath as realpath3, stat as stat3 } from "node:fs/promises";
import { basename as basename4, dirname as dirname6, join as join6 } from "node:path";

// src/core/viewmodel.ts
function toolBars(s) {
  const categories2 = ["edit", "read", "search", "shell", "web", "agent", "other"];
  const mcp = s.mcpToolCalls ?? 0;
  const bars = categories2.map((label) => ({
    label: String(label),
    count: s.toolCategories[label] - (label === "other" ? mcp : 0)
  }));
  if (mcp) bars.push({ label: copy.mcp, count: mcp });
  return bars.filter((bar) => bar.count > 0).sort((a, b) => b.count - a.count);
}
function crewModels(s, reveal, visible) {
  const rows = /* @__PURE__ */ new Map();
  for (const model of s.models) {
    if (reveal && !visible(model.name)) continue;
    const name3 = reveal ? model.name : copy.model(model.family);
    const row = rows.get(name3) ?? { name: name3, messages: 0, tokens: 0 };
    const { input, output, cacheRead, cacheWrite } = model.tokens;
    row.messages += model.messages;
    row.tokens += input + output + cacheRead + cacheWrite;
    rows.set(name3, row);
  }
  return [...rows.values()];
}
function ranked(rows, limit = 5) {
  return rows.sort((a, b) => b.value - a.value).slice(0, limit);
}
function times(year, stats2) {
  const weekdays = Array(7).fill(0);
  const first = new Date(Date.UTC(year, 0)).getUTCDay();
  stats2.daily.forEach((value, i) => {
    weekdays[(first + i) % 7] += value;
  });
  function group(label, values, name3) {
    return { label, rows: ranked(values.flatMap((value, i) => value ? [{ label: name3(i), value }] : []), 3) };
  }
  return [
    group("Months", stats2.months, (i) => copy.months[i]),
    group("Weekdays", weekdays, (i) => copy.weekdays[i]),
    group("Hours", stats2.hours, copy.hour)
  ];
}
function buildViewModel(y, o, privateTerms = []) {
  const { meta, stats: s, enrichment: e } = y;
  const reveal = o.mode === "reveal";
  const hidden = [...o.hiddenProjects, ...o.hiddenTopics];
  if (reveal) {
    for (const t of e?.topics ?? []) {
      if (mentions(t.label, o.hiddenTopics)) hidden.push(...t.match);
    }
  }
  const ctx = guardContext(s, e, hidden);
  ctx.extraTerms.push(...privateTerms);
  const visible = (text2) => !mentions(text2, hidden);
  const safe = (text2) => reveal ? visible(text2) : guardPublic(text2, ctx).ok;
  const coverage2 = { ...s.coverage, ...meta.coverage };
  const transcript2 = transcriptCoverage(coverage2);
  const note = transcript2.since > meta.year + "-01-31" && transcript2.until >= transcript2.since ? copy.coverage(transcript2.since, transcript2.until, coverage2["claude-code"]?.transcriptFrom === transcript2.since) : void 0;
  const full = transcript2.available;
  const values = statValues(s, coverage2);
  const scenes = [];
  function untrusted(guarded, slot, text2, fallback) {
    if (text2.trim() && safe(text2)) return text2;
    guarded.push(slot);
    return fallback;
  }
  function tierLine(guarded, slot, tier2, fallback, stat4) {
    const line = tier2?.[o.mode];
    return line ? untrusted(guarded, slot, interpolate(line, values, stat4), fallback) : fallback;
  }
  function add(id, texts, data, usesTranscript = false, guarded) {
    const vm = { id, mode: o.mode, texts: { heading: copy[id], ...texts }, data };
    if (usesTranscript && note) vm.coverageNote = note;
    if (id === "topTopics" && meta.machines > 1 && e?.topics.some((t) => t.count))
      vm.coverageNote = copy.localTopics;
    if (guarded?.length) vm.data.guarded = guarded;
    scenes.push(vm);
    return vm;
  }
  const year = copy.year(meta.year);
  const sessions = copy.sessions(s.sessions);
  const days = copy.days(s.activeDays);
  const streak = copy.streak(s.longestStreak.days);
  const hours2 = {};
  if (full && s.activeHours) hours2.hours = copy.hours(s.activeHours);
  const cost = o.showCost && s.cost.usd > 0;
  const price = {};
  if (cost) price.cost = copy.cost(s.cost);
  const title = (guarded) => e?.title ? untrusted(guarded, "title", interpolate(e.title.text, values), fallbackTitle(s)) : fallbackTitle(s);
  const fingerprint = { year: meta.year, daily: s.daily, months: s.months };
  add("cover", { year, sessions }, { ...fingerprint, sessions: s.sessions });
  if (s.activeDays) {
    const { from, to } = s.longestStreak;
    add("showingUp", { days, streak, ...hours2 }, {
      daily: s.daily,
      activeDays: s.activeDays,
      longestStreak: { from, to, days: s.longestStreak.days },
      ...full && { activeHours: s.activeHours }
    }, full);
  }
  if (s.hours.some(Boolean))
    add("rhythm", { peak: copy.peak(s.peakHours) }, { hours: s.hours, peakHours: s.peakHours });
  const groups = times(meta.year, s);
  if (groups.some((g) => g.rows.length)) add("yourTop", {}, { groups: groups.filter((g) => g.rows.length) });
  if (e?.eras.length) {
    const guarded = [];
    const start = Date.UTC(meta.year, 0);
    const length = (Date.UTC(meta.year + 1, 0) - start) / 864e5;
    const day = (date4) => (Date.parse(date4) - start) / 864e5;
    const eras = e.eras.flatMap(({ from, to, label }, i) => {
      const first = day(from), end = day(to) + 1;
      if (!(first >= 0 && first < end && end <= length)) return [];
      const a = copy.months[new Date(from).getUTCMonth()], b = copy.months[new Date(to).getUTCMonth()];
      const total = s.daily.slice(first, end).reduce((sum, n) => sum + n, 0);
      return [{
        from,
        to,
        start: first / length,
        end: end / length,
        rate: total / (end - first),
        range: a === b ? a : a + "\u2013" + b,
        label: untrusted(guarded, `eras:${i}:label`, interpolate(label[o.mode], values), copy.era(i))
      }];
    });
    if (eras.length) add("eras", {}, { eras, months: s.months }, false, guarded);
  }
  const cli = meta.sources.some((source5) => source5 === "claude-code" || source5 === "codex");
  const projects = s.projects.filter((p) => visible(p.label) && (p.commits > 0 || cli && (p.prompts > 0 || (p.cliSessions ?? p.sessions) > 0)));
  const commits2 = projects.reduce((total, p) => total + (p.commits || 0), 0);
  const busiest = projects.reduce((peak2, p) => Math.max(peak2, p.activeDays), 0);
  const activity2 = reveal ? "Busiest project: " + copy.days(busiest) : days + " across " + copy.projects(projects.length);
  const bars = full ? toolBars(s) : [];
  if (projects.length) {
    add("built", {
      projects: copy.projects(projects.length),
      activity: activity2,
      ...commits2 && { commits: copy.commits(commits2) }
    }, {
      projectCount: projects.length,
      commits: commits2,
      categories: bars,
      ...reveal && { projects: projects.slice(0, 3).map(({ label, sessions: sessions2, prompts, commits: commits3, activeDays, peakHour, added, deleted }) => ({ label, sessions: sessions2, prompts, commits: commits3, activeDays, peakHour, added, deleted })) }
    }, bars.length > 0);
  }
  if (reveal && projects.length) add("topProjects", { projects: copy.projects(projects.length), activity: activity2 }, {
    rows: ranked(projects.map((p) => ({ label: p.label, value: p.activeDays, commits: p.commits }))),
    projectCount: projects.length,
    commits: commits2
  });
  if (e?.topics.length) {
    const guarded = [];
    const specific = e.topics.filter((t) => t.count !== 0 && (!reveal || visible(t.label))).map((t, i) => ({
      label: reveal ? t.label : untrusted(guarded, `topics:${i}:label`, t.category, copy.category),
      count: t.count
    }));
    const totals = /* @__PURE__ */ new Map();
    for (const { label, count: count4 } of specific) {
      if (count4 === void 0) continue;
      const union2 = !reveal && e?.categoryCounts && Object.hasOwn(e.categoryCounts, label) ? e.categoryCounts[label] : count4;
      totals.set(label, Math.max(totals.get(label) ?? 0, union2));
    }
    const rows = ranked(Array.from(totals, ([label, value]) => ({ label, value })));
    if (rows.length) add("topTopics", {}, { rows }, false, guarded);
  }
  const big = s.biggestDay;
  const longest = s.longestSession;
  if (big.date) {
    const guarded = [];
    const biggest = copy.biggest(big);
    add("bigOne", {
      biggest,
      ...longest.minutes > 0 && { session: copy.session(longest.minutes, reveal && longest.lowerBound) },
      ...e?.bigOne && { line: tierLine(guarded, "line", e.bigOne, biggest) }
    }, {
      repeatsBiggest: /\{biggestDay(?:\.prompts)?\}/.test(e?.bigOne?.[o.mode] ?? ""),
      daily: s.daily,
      biggestDay: { date: big.date, prompts: big.prompts, ...full && { activeMinutes: big.activeMinutes } },
      ...longest.minutes > 0 && { longestSession: {
        minutes: longest.minutes,
        prompts: longest.prompts,
        ...longest.lowerBound && { lowerBound: true },
        ...longest.start && { start: longest.start },
        ...longest.activity && { activity: longest.activity },
        ...longest.elapsedMinutes !== void 0 && { elapsedMinutes: longest.elapsedMinutes },
        ...reveal && longest.project && visible(longest.project) && { project: longest.project }
      } }
    }, false, guarded);
  }
  const rapidGuarded = [];
  const templates = rapidLines(s, full);
  const facts = e?.rapidFire.slice(0, 6) ?? [];
  const used = /* @__PURE__ */ new Set(["activeDays", "biggestDay", "tokens.total", "longestSession.minutes"]);
  const kickers = [];
  const lines2 = [];
  for (let i = 0; i < Math.max(4, facts.length); i++) {
    const fact = facts[i];
    const stat4 = fact && canonicalStat(fact.stat).replace(/\.(days|prompts)$/, "");
    const line = tierLine(rapidGuarded, "lines:" + i, fact?.line, "", fact?.stat);
    const selected = line && values.get(fact.stat) && !used.has(stat4) ? { stat: stat4, line } : templates.find((t) => !used.has(t.stat));
    if (!selected) continue;
    used.add(selected.stat);
    kickers.push(rapidKicker(selected.stat));
    lines2.push(selected.line.replace(/\.{2,}$/, "."));
  }
  if (lines2.length) add("rapidFire", {}, { lines: lines2, kickers }, full, rapidGuarded);
  const models = crewModels(s, reveal, visible);
  const sources = meta.sources.map((source5) => {
    const { sessions: sessions2, share, prompts } = s.bySource[source5];
    return { source: source5, sessions: sessions2, share, prompts };
  });
  if (sources.length || models.length)
    add("crew", {}, { sources, models });
  const families2 = ranked(crewModels(s, false, visible).flatMap((m) => m.messages ? [{ label: m.name, value: m.messages }] : []));
  if (families2.length) add("topModels", {}, {
    rows: families2,
    shares: sources.filter((s2) => s2.prompts).map((s2) => ({ label: copy.share(s2.source, s2.share), value: s2.share }))
  });
  if (s.tokens.total) {
    const linked = Object.values(s.cost.byProject).reduce((sum, usd) => sum + usd, 0);
    const descending = (a, b) => b.costUsd - a.costUsd;
    const estimated = new Set(s.projects.filter((p) => p.costEstimated).map((p) => p.label));
    const unlinkedUsd = s.cost.usd - linked;
    const tolerance = 1e-9 * Math.max(1, s.cost.usd);
    const fuel = add("fuel", { tokens: copy.tokens(s.tokens.total), ...price }, {
      tokens: s.tokens.total,
      ...cost && { costUsd: s.cost.usd, asOf: s.cost.asOf },
      ...cost && reveal && {
        byProject: Object.entries(s.cost.byProject).filter(([label, usd]) => usd > 0 && visible(label)).map(([label, costUsd2]) => ({ label, costUsd: costUsd2, costEstimated: estimated.has(label) })).sort(descending),
        ...unlinkedUsd > tolerance && { unlinkedUsd },
        byModel: Object.entries(s.cost.byModel).filter(([name3]) => visible(name3)).map(([name3, costUsd2]) => ({ name: name3, costUsd: costUsd2 })).sort(descending),
        unpriced: s.cost.unpriced.filter(visible)
      }
    });
    if (cost && reveal) {
      const notes = [];
      if (estimated.size) notes.push(copy.projectEstimate);
      if (unlinkedUsd > s.cost.usd * 0.1 + tolerance) notes.push(copy.projectCoverage);
      if (notes.length) fuel.coverageNote = notes.join("\n");
    }
  }
  const moves2 = ranked(bars.filter((b) => b.label !== "other").map((b) => ({ label: copy.moveLabel(b.label), value: b.count })));
  if (moves2.length) add("topMoves", {}, { rows: moves2 }, true);
  const { sessionMinutes, autonomy, interruptsPerSession } = s.growth;
  const comparison = ({ early, late }) => ({ early, late });
  if (transcript2.comparable && [sessionMinutes, autonomy, interruptsPerSession].some((m) => m.early || m.late)) {
    const guarded = [];
    const fallback = copy.growthLine(s);
    const line = tierLine(guarded, "line", e?.growth, fallback);
    const format = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    const from = Date.parse(transcript2.since), to = Date.parse(transcript2.until);
    const offset = (growthDays - 1) * 864e5;
    const span = format.format(from) + "\u2013" + format.format(from + offset) + " vs. " + format.format(to - offset) + "\u2013" + format.format(to);
    add("growth", { line, span }, {
      sessionMinutes: comparison(sessionMinutes),
      autonomy: comparison(autonomy),
      interruptsPerSession: comparison(interruptsPerSession)
    }, true, guarded);
  }
  const badges = s.badges.filter((b) => full || !["longHaul", "toolbox"].includes(b.id)).map(({ id, name: name3, tier: tier2, value }) => ({ id, name: name3, tier: tier2, value }));
  if (badges.length) add("badges", {}, { badges }, badges.some((b) => ["longHaul", "toolbox"].includes(b.id)));
  const titleGuarded = [];
  add("title", {
    title: title(titleGuarded),
    why: tierLine(titleGuarded, "why", e?.title?.why, copy.why(s)),
    ...e?.title?.emoji && { emoji: untrusted(titleGuarded, "emoji", e.title.emoji, copy.emoji) }
  }, { hours: s.hours, daily: s.daily }, false, titleGuarded);
  const panels = [
    ["Active days", number(s.activeDays)],
    ["Longest streak", number(s.longestStreak.days) + (s.longestStreak.days === 1 ? " day" : " days")],
    full && s.activeHours ? ["Active hours", s.activeHours < 0.5 ? "< 1" : "\u2248 " + number(Math.round(s.activeHours))] : ["Sessions", number(s.sessions)],
    families2.length ? ["Top model", families2[0].label] : ["Prompts", number(s.prompts)],
    groups[0].rows.length ? ["Top month", groups[0].rows[0].label] : ["Commits", number(s.commits.count)],
    ...moves2.length ? [["Top move", moves2[0].label]] : [],
    ["Badges", number(badges.length)],
    ...s.tokens.total ? [["Tokens", number(s.tokens.total)]] : [],
    ...cost ? [["API list prices", "\u2248 " + copy.price(s.cost.usd)]] : []
  ];
  const textures = {
    "Active days": s.daily,
    "Longest streak": [s.longestStreak.days],
    "Active hours": s.hours,
    Sessions: sources.map((source5) => source5.sessions),
    "Top model": families2.map((row) => row.value),
    Prompts: s.daily,
    "Top month": s.months,
    Commits: [s.commits.count],
    "Top move": moves2.map((row) => row.value),
    Badges: [badges.length],
    Tokens: [s.tokens.input, s.tokens.output, s.tokens.cacheRead, s.tokens.cacheWrite],
    // Legacy inactive sources may have empty counter objects. Only export numbers.
    ...cost && { "API list prices": Object.values(s.cost.bySource).map((value) => typeof value === "number" ? value : 0) }
  };
  const summaryGuarded = [];
  add("summary", { year, title: title(summaryGuarded), days, streak, sessions, ...hours2, ...price }, {
    ...fingerprint,
    panels,
    textures,
    sunHour: s.peakHours[0],
    activeDays: s.activeDays,
    sessions: s.sessions,
    prompts: s.prompts,
    ...cost && { costUsd: s.cost.usd }
  }, full, summaryGuarded);
  return scenes;
}
function publicPayload(book, identities2) {
  const { meta, stats: stats2 } = book;
  const { input, output, cacheRead, cacheWrite } = stats2.tokens;
  const { usd, asOf, byModel, unpriced } = stats2.cost;
  const privateTerms = [.../* @__PURE__ */ new Set([...identities2, ...stats2.models.map((m) => m.name), ...Object.keys(byModel), ...unpriced])];
  const models = (showCost) => buildViewModel(book, {
    mode: "public",
    hiddenProjects: [],
    hiddenTopics: [],
    showCost
  }, privateTerms);
  const scenes = stats2.sessions || stats2.prompts || stats2.commits.count ? models(true) : [];
  const rankedModels = scenes.some((vm) => vm.id === "topModels");
  return {
    kind: "yearwoven.public",
    meta: { year: meta.year, overlap: meta.overlap },
    stats: { peakHours: stats2.peakHours, tokens: { input, output, cacheRead, cacheWrite }, cost: { usd, asOf } },
    scenes: scenes.filter((vm) => vm.id !== "crew" || !rankedModels),
    // Only Fuel and Summary change when Show cost is unchecked.
    withoutCost: usd && scenes.length ? models(false).filter((vm) => vm.id === "fuel" || vm.id === "summary") : []
  };
}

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
  award("bilingual", [s.bySource["claude-code"], s.bySource.codex].filter((x) => x.sessions > 0).length, 2);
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
      longContextMultiplier: 5,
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
  function base(t) {
    const hour2 = t.cacheWrite1h ?? 0;
    return t.input * p.input + t.output * p.output + t.cacheRead * p.cacheRead + (t.cacheWrite - hour2) * p.cacheWrite + hour2 * 2 * p.input;
  }
  const premium = tokens2.longContext && p.longContextMultiplier ? base(tokens2.longContext) * (p.longContextMultiplier - 1) : 0;
  return (base(tokens2) + premium) / 1e6;
}

// src/core/session.ts
var slotMs = 15 * 6e4;
var maxLaps = 7;
var maxSlots = maxLaps * 96;
function validTrace({ start, activity: activity2, elapsedMinutes }) {
  if (start !== void 0) {
    if (typeof start !== "string" || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(start)) return false;
    const time = Date.parse(start + "Z");
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 16) !== start) return false;
  }
  return (activity2 === void 0 || Array.isArray(activity2) && activity2.length <= maxSlots && activity2.every((n) => Number.isSafeInteger(n) && n >= 0)) && (elapsedMinutes === void 0 || typeof elapsedMinutes === "number" && Number.isFinite(elapsedMinutes) && elapsedMinutes >= 0);
}
var gapMinutes = 6 * 60;
function stretchFromHistory(session) {
  return !!(session.historyOnly || session.stretchHistoryOnly);
}
function transcriptMinutes(session) {
  if (!session.prompts || session.historyOnly) return void 0;
  return session.transcriptMinutes ?? (session.stretchHistoryOnly ? void 0 : session.minutes);
}
function stretchMinutes(session) {
  const span = session.elapsedMinutes ?? (session.start ? session.minutes : (session.last - session.first) / 6e4);
  if (session.stretchPrompts === void 0 && span > gapMinutes && span - session.minutes > gapMinutes) return void 0;
  return span;
}
function longestStretch(times2, prompts) {
  let best = { start: times2[0], elapsed: 0, count: 0 };
  let first = 0, nextPrompt = 0;
  for (let i = 0; i < times2.length; i++) {
    if (i + 1 < times2.length && times2[i + 1] - times2[i] <= gapMinutes * 6e4) continue;
    const start = times2[first], elapsed = times2[i] - start;
    const before = nextPrompt;
    while (nextPrompt < prompts.length && prompts[nextPrompt] <= times2[i]) nextPrompt++;
    const count4 = nextPrompt - before;
    if (elapsed > best.elapsed || elapsed === best.elapsed && count4 > best.count)
      best = { start, elapsed, count: count4 };
    first = i + 1;
  }
  return best;
}

// src/core/stats-builder.ts
var pad = (n) => String(n).padStart(2, "0");
var hours = () => Array(24).fill(0);
var emptyTokens = () => ({ input: 0, output: 0, cacheWrite: 0, cacheRead: 0 });
function addCounts(target, delta) {
  target.input += delta.input;
  target.output += delta.output;
  target.cacheWrite += delta.cacheWrite;
  target.cacheRead += delta.cacheRead;
  if (delta.cacheWrite1h) target.cacheWrite1h = (target.cacheWrite1h ?? 0) + delta.cacheWrite1h;
}
function addTokens(target, delta) {
  addCounts(target, delta);
  if (delta.longContext) addCounts(target.longContext ??= emptyTokens(), delta.longContext);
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
    bySource: { "claude-code": 0, codex: 0 }
  };
}
function dailyUsage(day, source5) {
  const sources = day.usageBySource ??= {};
  return sources[source5] ??= {};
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
  setCoverage(source5, coverage2) {
    this.raw.coverage[source5] = { ...coverage2 };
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
    const { sessionKey, ts, source: source5 } = e;
    const day = raw.days[date4] ??= newDay();
    const session = raw.sessions[sessionKey] ??= { source: source5, first: ts, last: ts, prompts: 0, tools: 0, minutes: 0 };
    session.first = Math.min(session.first, ts);
    session.last = Math.max(session.last, ts);
    if (e.project !== void 0) session.project ??= e.project;
    let times2 = this.times.get(sessionKey);
    if (!times2) this.times.set(sessionKey, times2 = []);
    times2.push(ts);
    this.include(day.sessions, sessionKey);
    const project = e.project === void 0 ? void 0 : raw.projects[e.project] ??= newProject();
    if (project) this.include(project.sessions, sessionKey);
    switch (e.kind) {
      case "prompt": {
        day.prompts++;
        day.bySource[source5]++;
        if (hour2 < 5) day.midnightPrompt = true;
        raw.hours[hour2]++;
        session.prompts++;
        let prompts = this.promptTimes.get(sessionKey);
        if (!prompts) this.promptTimes.set(sessionKey, prompts = []);
        prompts.push(ts);
        if (e.historyOnly) session.historyOnly = true;
        if (project && e.project !== void 0) {
          const counts2 = dailyUsage(day, source5).promptsByProject ??= /* @__PURE__ */ Object.create(null);
          counts2[e.project] = (counts2[e.project] ?? 0) + 1;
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
        const name3 = e.tool ?? "other";
        raw.tools[name3] = (raw.tools[name3] ?? 0) + 1;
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
        const sourceModels = raw.tokensBySource[source5] ??= /* @__PURE__ */ Object.create(null);
        addTokens(sourceModels[model] ??= emptyTokens(), e.tokens);
        const models = project ? project.tokensByModel : dailyUsage(day, source5).unlinkedByModel ??= /* @__PURE__ */ Object.create(null);
        addTokens(models[model] ??= emptyTokens(), e.tokens);
        break;
      }
    }
  }
  result() {
    const slots = /* @__PURE__ */ new Map();
    for (const day of Object.values(this.raw.days)) day.minutes = 0;
    for (const [key2, times2] of this.times) {
      const session = this.raw.sessions[key2];
      const prompts = this.promptTimes.get(key2);
      if (!prompts) continue;
      times2.sort((a, b) => a - b);
      prompts.sort((a, b) => a - b);
      const { start, elapsed, count: count4 } = longestStretch(session.historyOnly ? prompts : times2, prompts);
      session.stretchPrompts = count4;
      const { date: date4, hour: hour2, minute } = this.clock(start);
      session.start = date4 + "T" + pad(hour2) + ":" + pad(minute);
      const bins = Math.min(maxSlots, Math.floor(elapsed / slotMs) + 1);
      session.activity = Array(bins).fill(0);
      for (const ts of prompts) {
        if (ts < start || ts > start + elapsed) continue;
        const slot = Math.floor((ts - start) / slotMs);
        if (slot < bins) session.activity[slot]++;
      }
      let active = 0;
      for (let i = 0; i < times2.length; i++) {
        const { date: date5, hour: hour3, minute: minute2 } = this.clock(times2[i]);
        const slot = hour3 * 4 + Math.floor(minute2 / 15);
        slots.set(date5, (slots.get(date5) ?? 0n) | 1n << BigInt(slot));
        if (!i) continue;
        const gap = times2[i] - times2[i - 1];
        if (gap === 0 || gap > 30 * 6e4) continue;
        active += gap;
        this.raw.days[date5].minutes += gap / 6e4;
      }
      session.minutes = active / 6e4;
      if (elapsed !== active) session.elapsedMinutes = elapsed / 6e4;
      else delete session.elapsedMinutes;
    }
    for (const [date4, bits] of slots) this.raw.days[date4].slots = bits.toString(16).padStart(24, "0");
    return this.raw;
  }
};

// src/core/types.ts
var sourceIds = ["claude-code", "codex"];

// src/core/derive.ts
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
  const sums = hours2.map((value, i) => {
    for (let j = 1; j < width; j++) value += hours2[(i + j) % 24];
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
    bySource: { "claude-code": 0, codex: 0 }
  };
  const prices = new Map(Object.entries(raw.models).filter(([, t]) => t.input || t.output || t.cacheRead || t.cacheWrite).map(([name3]) => [name3, priceFor(name3, table)]));
  function subtotal(models) {
    let usd = 0;
    for (const [name3, tokens2] of Object.entries(models)) {
      const price = prices.get(name3);
      if (price) usd += costUsd(tokens2, price);
    }
    return usd;
  }
  for (const [name3, price] of prices) {
    if (!price) cost.unpriced.push(name3);
    else {
      cost.byModel[name3] = costUsd(raw.models[name3], price);
      cost.usd += cost.byModel[name3];
    }
  }
  for (const source5 of sourceIds) cost.bySource[source5] = subtotal(raw.tokensBySource?.[source5] ?? {});
  for (const [label, project] of Object.entries(raw.projects))
    cost.byProject[label] = subtotal(project.tokensByModel);
  const estimated = /* @__PURE__ */ new Set();
  function allocate({ promptsByProject, unlinkedByModel }) {
    if (!promptsByProject || !unlinkedByModel) return;
    const usd = subtotal(unlinkedByModel);
    const total = Object.values(promptsByProject).reduce((sum, count4) => sum + count4, 0);
    if (!usd || !total) return;
    for (const [label, count4] of Object.entries(promptsByProject)) {
      if (!count4) continue;
      cost.byProject[label] += usd * count4 / total;
      estimated.add(label);
    }
  }
  for (const day of Object.values(raw.days)) {
    allocate(day);
    for (const usage3 of Object.values(day.usageBySource ?? {})) allocate(usage3);
  }
  return { cost, estimated };
}
function usage(raw) {
  const tokens2 = { ...emptyTokens(), total: 0 };
  const models = Object.entries(raw.models).map(([name3, { messages, input, output, cacheRead, cacheWrite }]) => {
    const counts2 = { input, output, cacheRead, cacheWrite };
    addTokens(tokens2, counts2);
    const family = families.find(([pattern]) => pattern.test(name3))?.[1] ?? "other";
    return { name: name3, family, tokens: counts2, messages };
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
  for (const [name3, count4] of Object.entries(raw.tools)) {
    if (name3.startsWith("mcp__")) mcpToolCalls += count4;
    toolCategories[categories.get(name3) ?? "other"] += count4;
  }
  return { tokens: tokens2, models, toolCategories, mcpToolCalls };
}
function growth(raw, dates) {
  const { since, until, comparable } = transcriptCoverage(raw.coverage);
  const span = dates.filter((d) => d >= since && d <= until);
  const clock = localClock(raw.timeZone);
  function window(days) {
    let count4 = 0, measured = 0, minutes = 0, prompts = 0, tools = 0, interrupts = 0;
    if (!comparable || span.length < 2 * growthDays) return { count: count4, measured, minutes, prompts, tools, interrupts };
    for (const s of Object.values(raw.sessions)) {
      if (!s.prompts || s.historyOnly || !raw.coverage[s.source]?.transcriptFrom) continue;
      if (clock(s.first).date < days[0] || clock(s.last).date > days[days.length - 1]) continue;
      count4++;
      const active = transcriptMinutes(s);
      if (active !== void 0) {
        measured++;
        minutes += active;
      }
      prompts += s.prompts;
      tools += s.tools;
      interrupts += s.interrupts ?? 0;
    }
    return { count: count4, measured, minutes, prompts, tools, interrupts };
  }
  const early = window(span.slice(0, growthDays));
  const late = window(span.slice(-growthDays));
  function compare2(metric, denominator) {
    if (!early[denominator] || !late[denominator]) return { early: 0, late: 0 };
    return { early: early[metric] / early[denominator], late: late[metric] / late[denominator] };
  }
  return {
    sessionMinutes: compare2("minutes", "measured"),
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
  const bySource2 = Object.fromEntries(sourceIds.map((source5) => [source5, { prompts: 0, sessions: 0, agentRuns: 0, share: 0 }]));
  for (const [i, date4] of dates.entries()) {
    const day = raw.days[date4];
    if (day) {
      prompts += day.prompts;
      toolCalls += day.tools;
      interrupts += day.interrupts;
      if (day.midnightPrompt) midnightDays++;
      for (const source5 of sourceIds) bySource2[source5].prompts += day.bySource[source5];
      const activeMinutes = BigInt("0x" + day.slots).toString(2).replaceAll("0", "").length * 15;
      totalMinutes += activeMinutes;
      if (day.prompts > biggestDay.prompts)
        biggestDay = { date: date4, prompts: day.prompts, activeMinutes };
    }
    if (daily[i]) {
      activeDays++;
      months[Number(date4.slice(5, 7)) - 1] += daily[i];
      run2++;
      if (run2 > longestStreak.days)
        longestStreak = { days: run2, from: dates[i - run2 + 1], to: date4 };
    } else run2 = 0;
    if (date4 === covered.at(-1)) currentStreak = run2;
  }
  let longestSession;
  for (const session of Object.values(raw.sessions)) {
    const { source: source5, project, start: start2, activity: activity2 } = session;
    if (session.prompts === 0) {
      bySource2[source5].agentRuns++;
      continue;
    }
    bySource2[source5].sessions++;
    const minutes = stretchMinutes(session);
    if (minutes === void 0) continue;
    const historyOnly = stretchFromHistory(session);
    const prompts2 = session.stretchPrompts ?? session.legacyPrompts ?? session.prompts;
    const winsTie = longestSession && minutes === longestSession.minutes && (!!longestSession.lowerBound !== !!historyOnly ? !historyOnly : prompts2 > longestSession.prompts);
    if (!longestSession || minutes > longestSession.minutes || winsTie)
      longestSession = { minutes, prompts: prompts2, project, start: start2, activity: activity2, ...historyOnly && { lowerBound: true } };
  }
  longestSession ??= { minutes: 0, prompts: 0 };
  longestSession.minutes = Math.min(longestSession.minutes, totalMinutes);
  for (const item of Object.values(bySource2)) item.share = prompts ? item.prompts / prompts : 0;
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
    bySource: bySource2,
    ...countSessions(raw),
    longestSession,
    hours: raw.hours,
    peakHours,
    growth: growth(raw, dates)
  };
}
function derive(raw, pricing) {
  const { cost, estimated } = costs(raw, pricing);
  const commits2 = { count: 0, added: 0, deleted: 0 };
  const projects = Object.entries(raw.projects).map(([label, p]) => {
    commits2.count += p.commitKeys.length;
    commits2.added += p.added;
    commits2.deleted += p.deleted;
    const sessions = p.sessions.map((key2) => raw.sessions[key2]).filter((s) => s?.prompts > 0 && s.project === label);
    return {
      label,
      sessions: sessions.length,
      cliSessions: sessions.length,
      activeDays: p.days.length,
      prompts: p.prompts,
      commits: p.commitKeys.length,
      added: p.added,
      deleted: p.deleted,
      peakHour: p.hours.some(Boolean) ? peak(p.hours, 1) : null,
      costUsd: cost.byProject[label],
      costEstimated: estimated.has(label)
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
var source3 = (v) => sourceIds.some((id) => id === v);
var count3 = (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
var fields = ["input", "output", "cacheWrite", "cacheRead"];
function validCounts(t) {
  return isRecord(t) && fields.every((key2) => count3(t[key2])) && (t.cacheWrite1h === void 0 || count3(t.cacheWrite1h) && count3(t.cacheWrite) && t.cacheWrite1h <= t.cacheWrite);
}
function validTokens(t) {
  if (!validCounts(t)) return false;
  const long = t.longContext;
  if (long === void 0) return true;
  if (!validCounts(long) || !fields.every((key2) => long[key2] <= t[key2])) return false;
  const hour2 = t.cacheWrite1h ?? 0, longHour = long.cacheWrite1h ?? 0;
  return longHour <= hour2 && long.cacheWrite - longHour <= t.cacheWrite - hour2;
}
function tokenMap(value) {
  return isRecord(value) && Object.values(value).every(validTokens);
}
function dailyUsage2(day, projects) {
  const { bySource: bySource2, usageBySource } = day;
  return isRecord(bySource2) && Object.entries(bySource2).every(([key2, n]) => source3(key2) ? count3(n) : n === 0) && validPool(day, projects) && (usageBySource === void 0 || isRecord(usageBySource) && Object.entries(usageBySource).every(([key2, pool]) => source3(key2) && isRecord(pool) && validPool(pool, projects)));
}
function validPool({ promptsByProject, unlinkedByModel }, projects) {
  return (promptsByProject === void 0 || isRecord(promptsByProject) && Object.entries(promptsByProject).every(([key2, n]) => Object.hasOwn(projects, key2) && count3(n))) && (unlinkedByModel === void 0 || tokenMap(unlinkedByModel));
}
function hasAggregates(raw) {
  if (!isRecord(raw) || !isRecord(raw.projects)) return false;
  const projects = raw.projects;
  return Number.isInteger(raw.year) && typeof raw.timeZone === "string" && Array.isArray(raw.hours) && raw.hours.length === 24 && Array.isArray(raw.warnings) && tokenMap(raw.models) && isRecord(raw.tokensBySource) && Object.keys(raw.tokensBySource).every(source3) && Object.values(raw.tokensBySource).every(tokenMap) && Object.values(projects).every((p) => isRecord(p) && tokenMap(p.tokensByModel)) && isRecord(raw.tools) && isRecord(raw.phrases) && isRecord(raw.coverage) && Object.keys(raw.coverage).every(source3) && isRecord(raw.days) && Object.values(raw.days).every((day) => isRecord(day) && validTokens(day.tokens) && dailyUsage2(day, projects) && typeof day.midnightPrompt === "boolean" && typeof day.slots === "string" && /^[0-9a-f]{24}$/i.test(day.slots)) && isRecord(raw.sessions) && Object.values(raw.sessions).every((s) => isRecord(s) && source3(s.source) && (s.historyOnly === void 0 || typeof s.historyOnly === "boolean") && (s.stretchHistoryOnly === void 0 || typeof s.stretchHistoryOnly === "boolean") && (s.transcriptMinutes === void 0 || typeof s.transcriptMinutes === "number" && Number.isFinite(s.transcriptMinutes) && s.transcriptMinutes >= 0) && (s.legacyPrompts === void 0 || count3(s.legacyPrompts) && count3(s.prompts) && s.legacyPrompts <= s.prompts) && (s.stretchPrompts === void 0 || count3(s.stretchPrompts) && count3(s.prompts) && s.stretchPrompts <= s.prompts) && typeof s.minutes === "number" && validTrace(s));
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
var credentialFlag = /(?<!\S)(?:--(?:token|password|api-key|secret)|-p(?=\s+\S{4,}))\s+(?:"[^"\r\n]*"?|'[^'\r\n]*'?|\S+)/gi;
var mkdirFlag = /(?<=(?:^|(?<!\S)(?:;|&&|\|\||\|)[ \t])[ \t]*mkdir[ \t]+)-p[ \t]+/my;
var mkdirArgument = /([^ \t\r\n]+)[ \t]*/y;
function isRelativeMkdir(text2, start) {
  mkdirFlag.lastIndex = start;
  if (!mkdirFlag.test(text2)) return false;
  mkdirArgument.lastIndex = mkdirFlag.lastIndex;
  let match, hasPath = false;
  while (match = mkdirArgument.exec(text2)) {
    const arg = match[1];
    if ([";", "&&", "||", "|"].includes(arg)) break;
    if (!/^[A-Za-z0-9_.][A-Za-z0-9_./-]*$/.test(arg) || arg.split("/").includes("..")) return false;
    hasPath = true;
  }
  return hasPath;
}
var patterns2 = [
  /\bauthorization:\s*(?:basic|bearer)\s+\S+/gi,
  credentialFlag,
  // Home names and path components can contain spaces, quotes and operators.
  // Keep the entire uncertain tail private, including for bare home names.
  /["'`]?(?:[a-z]:[\\/]users[\\/]|\/Users\/|\/home\/)[^\r\n]*/gi,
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
function identityPatterns({ redact = [] } = {}) {
  return new Set(redact.map(normalize).filter(Boolean).map((term) => {
    const literal = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("(?<![\\p{L}\\p{N}_])" + literal + "(?![\\p{L}\\p{N}_])", "giu");
  }));
}
function createScrubber(options2) {
  const identities2 = identityPatterns(options2);
  const checks = [...patterns2, ...identities2];
  return (raw) => {
    const text2 = normalize(raw);
    const ranges = [];
    for (const pattern of checks) {
      let match;
      while (match = pattern.exec(text2)) {
        if (pattern === credentialFlag && isRelativeMkdir(text2, match.index)) continue;
        if (identities2.has(pattern)) pattern.lastIndex = match.index + (match[0].codePointAt(0) > 65535 ? 2 : 1);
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
var DIGEST_LIMIT = 2e5;
var encoder = new TextEncoder();
var bytes = (value) => encoder.encode(JSON.stringify(value)).length;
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
  function add(month, source5, raw, label) {
    const text2 = excerpt(raw);
    if (!text2) return;
    const project2 = label && !privateLabel(label) ? label : void 0;
    const group = months[month - 1];
    group.count++;
    if (project2) addProject(project2, text2);
    const sample = { month, source: source5, ...project2 && { project: project2 }, text: text2 };
    const previous = group.unique.get(text2);
    if (!previous || compareSamples(sample, previous) < 0) group.unique.set(text2, sample);
  }
  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      const j = Math.floor(seed / 2 ** 32 * (i + 1));
      const item = items[i];
      items[i] = items[j];
      items[j] = item;
    }
    return items;
  }
  function finish(year, available) {
    const digest2 = {
      kind: "yearwoven.digest",
      schemaVersion: 1,
      year,
      profile: "cli",
      samples: [],
      projects: [],
      statKeys: [...statKeys],
      available
    };
    let remaining = DIGEST_LIMIT - bytes(digest2) - 1;
    let budget = remaining * 0.2;
    for (const [label, texts] of shuffle([...projects].sort(([a], [b]) => compare(a, b)))) {
      const project2 = { label, samples: shuffle([...texts].sort()).slice(0, 8) };
      while (project2.samples.length && bytes(project2) + 1 > budget) project2.samples.pop();
      if (!project2.samples.length) continue;
      const size = bytes(project2) + 1;
      digest2.projects.push(project2);
      budget -= size;
      remaining -= size;
    }
    const attributed = /* @__PURE__ */ new Set();
    const groups = months.map(({ unique, count: count4 }) => {
      const pool = [], alternatives = [];
      for (const sample of shuffle([...unique.values()].sort(compareSamples))) {
        if (attributed.has(sample.text)) alternatives.push(sample);
        else pool.push(sample);
        attributed.add(sample.text);
      }
      return { pool, alternatives, count: count4, taken: 0 };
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
    groups.forEach((_, i) => reserve(i, /* @__PURE__ */ new Set()));
    const seen = /* @__PURE__ */ new Set();
    function take(sample) {
      if (seen.has(sample.text)) return;
      const size = bytes(sample) + 1;
      if (size > remaining) return;
      seen.add(sample.text);
      digest2.samples.push(sample);
      groups[sample.month - 1].taken++;
      remaining -= size;
    }
    for (const sample of reserved.values()) take(sample);
    const minimum = bytes({ month: 1, source: "codex", text: " ".repeat(12) });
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
async function buildDigest(events, seed, options2 = {}) {
  const samples = sampler(seed, options2);
  let year = options2.year;
  let builder;
  for await (const event of events) {
    const date4 = new Date(event.ts);
    year ??= date4.getFullYear();
    if (!options2.stats) builder ??= new StatsBuilder(year, Intl.DateTimeFormat().resolvedOptions().timeZone);
    builder?.add(event);
    if (event.kind !== "prompt" || date4.getFullYear() !== year) continue;
    if (event.text) samples.add(date4.getMonth() + 1, event.source, event.text, event.project);
  }
  if (builder && options2.coverage)
    for (const [source5, range2] of Object.entries(options2.coverage)) builder.setCoverage(source5, range2);
  const stats2 = options2.stats ?? (builder && derive(builder.result(), defaultPricing));
  const values = stats2 && statValues(stats2);
  return samples.finish(year ?? (/* @__PURE__ */ new Date()).getFullYear(), canonicalStatKeys.filter((key2) => values?.get(key2)));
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
  return samples.finish(year, canonicalStatKeys.filter((key2) => available.has(key2)));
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
  const result = structuredClone(a);
  addTokens(result, b);
  return result;
}
var sumHours = (a, b) => a.map((n, i) => n + b[i]);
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
    ...mergeUsage(a, b),
    ...(a.usageBySource || b.usageBySource) && {
      usageBySource: mergeRecords(a.usageBySource ?? {}, b.usageBySource ?? {}, mergeUsage)
    },
    midnightPrompt: a.midnightPrompt || b.midnightPrompt
  };
}
function mergeUsage(a, b) {
  return {
    ...(a.promptsByProject || b.promptsByProject) && {
      promptsByProject: sumCounts(a.promptsByProject ?? {}, b.promptsByProject ?? {})
    },
    ...(a.unlinkedByModel || b.unlinkedByModel) && {
      unlinkedByModel: mergeRecords(a.unlinkedByModel ?? {}, b.unlinkedByModel ?? {}, sumTokens)
    }
  };
}
function mergeSession(a, b) {
  const project = [a.project, b.project].sort()[0];
  const recorded = (s) => s.stretchPrompts ?? s.activity?.reduce((sum, n) => sum + n, 0) ?? -1;
  const [trace] = [a, b].sort((x, y) => {
    const left = stretchMinutes(x), right = stretchMinutes(y);
    return Number(y.prompts > 0) - Number(x.prompts > 0) || Number(left === void 0) - Number(right === void 0) || Number(stretchFromHistory(x)) - Number(stretchFromHistory(y)) || (right ?? -1) - (left ?? -1) || y.minutes - x.minutes || recorded(y) - recorded(x) || (x.start ?? "Z").localeCompare(y.start ?? "Z") || String(x.activity).localeCompare(String(y.activity)) || (y.legacyPrompts ?? y.prompts) - (x.legacyPrompts ?? x.prompts);
  });
  const historyOnly = a.historyOnly && b.historyOnly;
  const totals = [a, b].map(transcriptMinutes).filter((n) => n !== void 0);
  const elapsedMinutes = trace.elapsedMinutes ?? (trace.start ? void 0 : stretchMinutes(trace));
  return {
    source: a.source,
    first: Math.min(a.first, b.first),
    last: Math.max(a.last, b.last),
    prompts: Math.max(a.prompts, b.prompts),
    tools: Math.max(a.tools, b.tools),
    ...historyOnly && { historyOnly: true },
    ...!historyOnly && stretchFromHistory(trace) && { stretchHistoryOnly: true },
    ...totals.length > 0 && { transcriptMinutes: Math.max(...totals) },
    ...(a.interrupts || b.interrupts) && { interrupts: Math.max(a.interrupts ?? 0, b.interrupts ?? 0) },
    ...trace.stretchPrompts !== void 0 ? { stretchPrompts: trace.stretchPrompts } : { legacyPrompts: trace.legacyPrompts ?? trace.prompts },
    ...trace.start && { start: trace.start },
    ...trace.activity && { activity: [...trace.activity] },
    ...elapsedMinutes !== void 0 && { elapsedMinutes },
    minutes: trace.minutes,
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
  const lines2 = exact && commitKeys.length ? mergeRecords(a.commitLines ?? {}, b.commitLines ?? {}, (x, y) => ({
    added: Math.max(x.added, y.added),
    deleted: Math.max(x.deleted, y.deleted)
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
var overlapNote = "Overlapping sessions. Some totals may be doubled.";
function mergeStatsFiles(files) {
  return mergeStatsWithMachines(files).raw;
}
function legacyContent(raw, content) {
  const detailed = /* @__PURE__ */ new Set();
  function include(t) {
    if (t.longContext !== void 0 || t.cacheWrite1h !== void 0) detailed.add(t);
  }
  Object.values(raw.models).forEach(include);
  for (const models of Object.values(raw.tokensBySource)) Object.values(models).forEach(include);
  for (const project of Object.values(raw.projects)) Object.values(project.tokensByModel).forEach(include);
  for (const day of Object.values(raw.days)) {
    include(day.tokens);
    for (const pool of [day, ...Object.values(day.usageBySource ?? {})])
      Object.values(pool.unlinkedByModel ?? {}).forEach(include);
  }
  if (!detailed.size) return content;
  return JSON.stringify(raw, function(key2, value) {
    if ((key2 === "longContext" || key2 === "cacheWrite1h") && detailed.has(this)) return void 0;
    return value;
  });
}
var machineIds = (file) => file.machines ?? [file.machine];
function uniqueHistories(files) {
  if (files.length === 1) return files;
  const exact = /* @__PURE__ */ new Map();
  const upgrades = /* @__PURE__ */ new Map();
  for (const file of files) {
    const content = JSON.stringify(file.raw);
    const copies = exact.get(content);
    if (copies) {
      copies.push(file);
      continue;
    }
    exact.set(content, [file]);
    const legacy = legacyContent(file.raw, content);
    if (legacy !== content) upgrades.set(legacy, upgrades.has(legacy) ? null : content);
  }
  const histories = /* @__PURE__ */ new Map();
  for (const [content, copies] of exact) {
    const id = upgrades.get(content) ?? content;
    const group = histories.get(id) ?? [];
    group.push(...copies);
    histories.set(id, group);
  }
  const required = /* @__PURE__ */ new Set();
  for (const [first, ...copies] of histories.values()) {
    const common2 = new Set(machineIds(first));
    for (const copy2 of copies) {
      if (!common2.size) break;
      const ids = new Set(machineIds(copy2));
      for (const id of common2) if (!ids.has(id)) common2.delete(id);
    }
    for (const id of common2) required.add(id);
  }
  const extra = (file) => machineIds(file).filter((id) => !required.has(id)).length;
  const key2 = (file) => JSON.stringify([[...machineIds(file)].sort(), file.machine]);
  return Array.from(histories, ([id, group]) => {
    const owner = group.reduce((a, b) => {
      const difference = extra(a) - extra(b);
      return difference < 0 || difference === 0 && key2(a) <= key2(b) ? a : b;
    });
    return { ...owner, raw: exact.get(id)[0].raw };
  });
}
function mergeStatsWithMachines(files) {
  if (!files.length) throw new Error("Expected at least one stats file");
  const unique = uniqueHistories(files);
  const machines = [...new Set(unique.flatMap(machineIds))].sort();
  const raws = unique.map(({ raw, machine }) => ({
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
      sessions: mergeRecords(a.sessions, b.sessions, (x, y, key2) => {
        collisions.add(key2);
        return mergeSession(x, y);
      }),
      projects: mergeRecords(a.projects, b.projects, mergeProject),
      models: mergeRecords(a.models, b.models, (x, y) => ({
        ...sumTokens(x, y),
        messages: x.messages + y.messages
      })),
      tokensBySource: mergeRecords(
        a.tokensBySource,
        b.tokensBySource,
        (x, y) => mergeRecords(x, y, sumTokens)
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
  return { raw: merged, machines };
}
function merge(files) {
  if (!files.length) throw new Error("Expected at least one file");
  if (files.every((f) => f.kind === "yearwoven.digest")) return mergeDigests(files);
  if (files.every((f) => f.kind === "yearwoven.stats")) return mergeStatsFiles(files);
  throw new Error("Cannot merge stats and digests together");
}

// src/core/yearbook.ts
var record2 = (v) => !!v && typeof v === "object" && !Array.isArray(v);
var shape = (fields2) => (v) => record2(v) && Object.entries(fields2).every(([key2, valid2]) => valid2(v[key2]));
var optional = (check) => (v) => v === void 0 || check(v);
var list = (check, size) => (v) => Array.isArray(v) && (size === void 0 || v.length === size) && v.every(check);
var boolean = (v) => typeof v === "boolean";
var text = (v) => typeof v === "string";
var number2 = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
var counts = (v) => record2(v) && Object.values(v).every(number2);
var keys = (names, check) => shape(Object.fromEntries(names.map((k) => [k, check])));
var date3 = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
var dateOrEmpty = (v) => v === "" || date3(v);
var source4 = (v) => sourceIds.some((id) => id === v);
var bySource = (check) => (v) => record2(v) && keys(sourceIds, check)(v) && Object.entries(v).every(([key2, value]) => source4(key2) || value === 0 || record2(value) && Object.values(value).every((n) => n === 0));
var range = shape({ from: date3, to: date3, transcriptFrom: optional(date3), transcriptTo: optional(date3) });
var coverage = (v) => record2(v) && Object.keys(v).every(source4) && Object.values(v).every(range);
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
  longestSession: (v) => record2(v) && validTrace(v) && shape({ lowerBound: optional(boolean), minutes: number2, prompts: number2, project: optional(text) })(v),
  bySource: bySource(keys(["sessions", "agentRuns", "prompts", "share"], number2)),
  models: list(shape({ name: text, family: (v) => typeof v === "string" && (v === "other" || modelNames.has(v)), tokens, messages: number2 })),
  tokens: (v) => tokens(v) && shape({ total: number2 })(v),
  cost: shape({ usd: number2, byModel: counts, bySource: bySource(number2), byProject: counts, unpriced: list(text), asOf: dateOrEmpty }),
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
    costUsd: number2,
    costEstimated: optional(boolean)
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
    sources: list(source4),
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
  yearwoven collect [--year 2026] [--out <file>] [--claude-dir <p>] [--codex-dir <p>] [--git-email <e>]\u2026 [--no-git]
  yearwoven merge [--year 2026] <stats\u2026 | digests\u2026> [--out <file>]
  yearwoven digest [--no-git] [--profile cli] [--out <file>] [--year 2026] [--claude-dir <p>] [--codex-dir <p>]
  yearwoven apply [--year 2026] <enrichment.json> [--show-terms] [--stats <file>]\u2026 [--out <yearbook.json>] [--claude-dir <p>] [--codex-dir <p>]
  yearwoven build [--year 2026] [--yearbook <file> | --stats <file>[,<file>\u2026]\u2026] [--out <dir>] [--public] [--open] [--host 127.0.0.1] [--port 4173]
    Repeat --stats or separate files with commas. Defaults to this year's collect file (previous year in January).
    Use --public to omit Reveal data for hosting. Review the page before publishing.
    Writes ./yearwoven-out/index.html by default. Use --open to serve the folder and open a browser.`;
var UsageError = class extends Error {
};
var buildDefaults = { host: "127.0.0.1", port: 4173 };
var options = {
  collect: ["--year", "--out", "--claude-dir", "--codex-dir", "--git-email", "--no-git"],
  merge: ["--year", "--out"],
  digest: ["--no-git", "--profile", "--out", "--year", "--claude-dir", "--codex-dir"],
  apply: ["--year", "--show-terms", "--stats", "--out", "--claude-dir", "--codex-dir"],
  build: ["--year", "--yearbook", "--stats", "--out", "--public", "--open", "--host", "--port"]
};
function isCommand(name3) {
  return Object.hasOwn(options, name3);
}
function defaultYear(now = /* @__PURE__ */ new Date()) {
  if (now.getMonth() !== 0) return now.getFullYear();
  const year = now.getFullYear() - 1;
  console.error("January default: using the previous year (" + year + "). Override with --year.");
  return year;
}
function parseArgs(argv) {
  const [command = "collect", ...args] = argv;
  if (command === "--help" || command === "-h") return { command: "help" };
  if (!isCommand(command)) throw new UsageError("Unknown command: " + command);
  const allowed = options[command];
  const files = [];
  const flags = /* @__PURE__ */ new Map();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === "--help" || flag === "-h") return { command: "help" };
    if (!flag.startsWith("-")) {
      files.push(flag);
      continue;
    }
    if (!allowed.includes(flag)) throw new UsageError("Unknown flag: " + flag);
    if (flags.has(flag) && flag !== "--git-email" && flag !== "--stats")
      throw new UsageError("Duplicate flag: " + flag);
    if (flag === "--no-git" || flag === "--open" || flag === "--public" || flag === "--show-terms") {
      flags.set(flag, []);
      continue;
    }
    const value = args[++i];
    if (!value || value.startsWith("-")) throw new UsageError("Missing value for " + flag);
    flags.set(flag, [...flags.get(flag) ?? [], value]);
  }
  if (command !== "merge" && command !== "apply" && files.length)
    throw new UsageError("Unexpected file for " + command);
  const get = (flag) => flags.get(flag)?.[0];
  const out = get("--out");
  const year = get("--year");
  if (year && !/^[1-9]\d{3}$/.test(year)) throw new UsageError("Expected a four-digit year");
  const sources = {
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
        ...sources,
        year: requested ?? defaultYear(),
        thenBuild: !argv.length,
        noGit: flags.has("--no-git"),
        gitEmails: flags.get("--git-email") ?? []
      };
    }
    case "merge":
      if (!files.length) throw new UsageError("Expected at least one stats or digest file");
      return { command, year: requested, out, files };
    case "digest":
      if (flags.has("--profile") && get("--profile") !== "cli") throw new UsageError("Expected profile cli");
      return { command, out, ...sources, year: requested ?? defaultYear(), noGit: flags.has("--no-git") };
    case "apply":
      if (files.length !== 1) throw new UsageError("Expected one enrichment file");
      return {
        command,
        year: requested,
        out,
        showTerms: flags.has("--show-terms"),
        enrichment: files[0],
        stats: stats2,
        ...sources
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
        ...flags.has("--public") && { publicOnly: true },
        host: get("--host") ?? buildDefaults.host,
        port: Number(port)
      };
    }
  }
}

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
  let oversized = 0, partial = 0, branchesOnly = 0;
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
      let trees = "";
      try {
        trees = await git([...dir, "worktree", "list", "--porcelain", "-z"]);
      } catch {
      }
      const detached = [...trees.matchAll(/\0HEAD ([a-f0-9]{40,64})\0detached\0/g)].map((m) => m[1]);
      const walk = (tips) => git([
        ...dir,
        ...args,
        ...Array.from(local, (e) => "--author=<" + e + ">"),
        ...promisor ? [] : ["--numstat"],
        ...tips,
        "--"
      ], opts.logMaxBuffer);
      try {
        log = await walk(detached);
      } catch (error) {
        if (!detached.length) throw error;
        log = await walk([]);
        branchesOnly++;
      }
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
  if (branchesOnly) opts.onWarn("Detached history omitted for repos: " + branchesOnly);
  if (partial) opts.onWarn("Line counts omitted for partial clones: " + partial);
  if (oversized) opts.onWarn(`${oversized} ${oversized === 1 ? "repo" : "repos"} skipped: git output too large`);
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
async function discoverRoots(claudeDir, codexDir, year, labels) {
  return resolveProjectRoots([...await claudeCodeCwds(claudeDir), ...await codexCwds(codexDir, year)], labels);
}
async function identities(repos = []) {
  const redact = [userInfo().username];
  async function read(args) {
    for (const key2 of ["user.name", "user.email"]) {
      try {
        const stdout = await git([...args, "--get-all", key2]);
        redact.push(...stdout.trim().split(/\r?\n/));
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === 1 && "stdout" in error && error.stdout === "" && "stderr" in error && error.stderr === "") continue;
        throw new Error("Could not read Git identities for redaction");
      }
    }
  }
  await read(["config"]);
  for (const repo of repos) {
    const config = ["--git-dir", repo, "config"];
    await read(config);
    await read([...config, "--local"]);
  }
  return [...new Set(redact)];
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
  out,
  noGit,
  claudeDir = join4(homedir5(), ".claude"),
  codexDir = join4(homedir5(), ".codex")
}) {
  const labels = /* @__PURE__ */ new Map();
  const roots = noGit ? void 0 : await discoverRoots(claudeDir, codexDir, year, labels);
  let warnings = 0;
  const coverage2 = {};
  const opts = (source5) => ({
    year,
    labels,
    includeText: true,
    onWarn: () => warnings++,
    onCoverage: (range2) => {
      coverage2[source5] = range2;
    }
  });
  async function* events() {
    yield* claudeCodeEvents(claudeDir, opts("claude-code"));
    yield* codexEvents(codexDir, opts("codex"));
    if (roots) yield* gitEvents(roots, [], { year, labels, onWarn: () => warnings++ });
  }
  const file = await buildDigest(events(), year, { year, coverage: coverage2, redact: await identities(roots?.repos.keys()) });
  if (warnings) console.error("Source warnings: " + warnings);
  await saveDigest(file, out);
}

// src/cli/merge.ts
import { readFile as readFile3 } from "node:fs/promises";
async function readInput(path) {
  try {
    return JSON.parse(await readFile3(path, "utf8"));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(`Invalid JSON in ${path}`, { cause: error });
    throw error;
  }
}
async function readStatsInput(path, collectYear) {
  try {
    return parseStatsFile(await readInput(path));
  } catch (error) {
    if (error.code === "ENOENT") {
      const advice = collectYear === void 0 ? "Check the --stats path or run yearwoven collect --out with the requested filename." : `Please run yearwoven collect --year ${collectYear} first.`;
      throw new Error(`Missing stats file ${path}. ${advice}`, { cause: error });
    }
    throw error;
  }
}
function record3(value) {
  return !!value && typeof value === "object";
}
function isDigest(f) {
  return record3(f) && f.kind === "yearwoven.digest" && f.schemaVersion === 1 && Number.isInteger(f.year) && f.profile === "cli" && Array.isArray(f.statKeys) && f.statKeys.every((k) => typeof k === "string") && (f.available === void 0 || Array.isArray(f.available) && f.available.every((k) => typeof k === "string")) && Array.isArray(f.samples) && f.samples.every((s) => record3(s) && typeof s.month === "number" && Number.isInteger(s.month) && s.month >= 1 && s.month <= 12 && typeof s.source === "string" && sourceIds.some((id) => id === s.source) && typeof s.text === "string" && (s.project === void 0 || typeof s.project === "string")) && Array.isArray(f.projects) && f.projects.every((p) => record3(p) && typeof p.label === "string" && Array.isArray(p.samples) && p.samples.every((t) => typeof t === "string"));
}
async function readMergeInput(path) {
  const file = await readInput(path);
  if (!record3(file) || file.kind !== "yearwoven.digest") return parseStatsFile(file);
  if (!isDigest(file)) throw new Error("Invalid digest file " + path);
  return file;
}
async function merge2(args) {
  const files = await Promise.all(args.files.map(readMergeInput));
  const { raw, machines } = files.every((f) => f.kind === "yearwoven.stats") ? mergeStatsWithMachines(files) : { raw: merge(files) };
  if (args.year && args.year !== raw.year) throw new Error("Input year does not match --year");
  if ("kind" in raw) return saveDigest(raw, args.out);
  await saveStats(raw, args.out, "merge", machines);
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
import { createReadStream as createReadStream2 } from "node:fs";
import { realpath as realpath2, stat as stat2 } from "node:fs/promises";
import { createServer } from "node:http";
import { BlockList, isIP } from "node:net";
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
    if (!path.startsWith("/") || path.startsWith("//") || /[\\:\0]/.test(path) || path.split("/").some((part) => part.startsWith(".")))
      return missing();
    const file = await realpath2(join5(root, path === "/" ? "index.html" : path.slice(1)));
    const local = relative(root, file);
    if (isAbsolute(local) || local.split(sep).some((part) => part.startsWith("."))) return missing();
    const info = await stat2(file);
    if (!info.isFile()) return missing();
    res.writeHead(200, {
      ...headers,
      "Content-Type": types[extname(file).toLowerCase()] ?? "application/octet-stream",
      "Content-Length": info.size
    });
    if (head) res.end();
    else await pipeline(createReadStream2(file), res);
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
var loopbackAddresses = new BlockList();
loopbackAddresses.addSubnet("127.0.0.0", 8);
loopbackAddresses.addAddress("::1", "ipv6");
function isLoopback(host) {
  const family = isIP(host);
  return host === "localhost" || family !== 0 && loopbackAddresses.check(host, family === 6 ? "ipv6" : "ipv4");
}
async function openStory(out, host = buildDefaults.host, requested = buildDefaults.port) {
  const { server, port, address } = await serve(out, host, requested);
  process.once("SIGINT", () => {
    server.close();
    server.closeAllConnections();
  });
  const loopback = isLoopback(address);
  const wildcard = address === "0.0.0.0" || address === "::";
  const name3 = wildcard ? "localhost" : address.includes(":") ? `[${address}]` : address;
  const url2 = `http://${name3}:${port}`;
  console.log(url2);
  console.error(`Viewer running (PID ${process.pid}). Stop it with: kill ${process.pid}`);
  if (!loopback) console.error("The folder is reachable on your network.");
  if (wildcard || loopback) openBrowser(url2);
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
async function loadStats(paths, year, report = console.error) {
  const collectYear = paths.length ? void 0 : year ?? defaultYear();
  if (collectYear !== void 0) {
    paths = [collectPath(collectYear)];
    report("Using default stats file: " + paths[0]);
  }
  const files = await Promise.all(paths.map((path) => readStatsInput(path, collectYear)));
  const { raw, machines } = mergeStatsWithMachines(files);
  if (year && year !== raw.year) throw new Error("Stats year does not match --year");
  if (raw.overlap) report(overlapNote);
  const stats2 = derive(raw, defaultPricing);
  const sources = Object.keys(stats2.coverage);
  const book = {
    kind: "yearwoven.yearbook",
    schemaVersion: 1,
    stats: stats2,
    meta: {
      year: raw.year,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      sources,
      machines: machines.length,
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
async function build({ stats: stats2, year, yearbook, publicOnly, out = "./yearwoven-out", open: open4, host, port }) {
  const book = yearbook ? await readYearbook(yearbook) : (await loadStats(stats2, year)).book;
  if (year && book.meta.year !== year) throw new Error("Yearbook year does not match --year");
  const html = await render(publicOnly ? publicPayload(book, book.enrichment ? await identities() : []) : book);
  const path = join6(out, "index.html");
  out = dirname6(path);
  await mkdir3(dirname6(out), { recursive: true, mode: 448 });
  let created = false;
  try {
    await mkdir3(out, { mode: 448 });
    created = true;
  } catch (error) {
    if (error.code !== "EEXIST" || !(await stat3(out)).isDirectory()) throw error;
  }
  if (process.platform !== "win32" && (created || basename4(await realpath3(out)) === "yearwoven-out"))
    await chmod(out, 448);
  await writePrivate(path, html);
  console.error("Wrote " + path);
  if (publicOnly) console.error("This page is meant for hosting. Review it before publishing.");
  else console.error("This folder contains personal stats. Don't share it. Share the PNGs instead.");
  if (open4) await openStory(out, host, port);
}

// src/cli/apply.ts
async function readEnrichment(path) {
  const file = await open3(path, "r");
  try {
    const bytes2 = Buffer.alloc(enrichmentLimit + 1);
    let size = 0;
    while (size < bytes2.length) {
      const { bytesRead } = await file.read(bytes2, size, bytes2.length - size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > enrichmentLimit) throw new Error("Enrichment exceeds 256 KB");
    return bytes2.toString("utf8", 0, size);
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
  claudeDir = join7(homedir6(), ".claude"),
  codexDir = join7(homedir6(), ".codex")
}) {
  const raw = await readEnrichment(enrichment2);
  const messages = [];
  const { book, sessions } = await loadStats(stats2, requested, (message) => messages.push(message));
  const { year } = book.meta;
  const paths = /* @__PURE__ */ new Map();
  const { value, dropped, totals } = parseEnrichment(raw, year, paths);
  const labels = /* @__PURE__ */ new Map();
  const roots = await discoverRoots(claudeDir, codexDir, year, labels);
  const guard = { projectLabels: [], extraTerms: await identities(roots.repos.keys()) };
  for (const message of messages) console.error(message);
  const terms = /* @__PURE__ */ new Map();
  const guarded = applyEnrichment(book.stats, value, guard, dropped, paths, !showTerms ? void 0 : (path2, term) => terms.set(path2, guard.extraTerms.includes(term) ? "[your git identity]" : term.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ")));
  let warnings = 0;
  const opts = {
    year,
    includeText: true,
    labels,
    onWarn: () => warnings++,
    onCoverage: () => {
    }
  };
  async function* localEvents() {
    yield* claudeCodeEvents(claudeDir, opts);
    yield* codexEvents(codexDir, opts);
  }
  async function* events() {
    for await (const event of localEvents()) {
      const session = sessions[event.sessionKey];
      if (session?.prompts && session.source === event.source && session.first <= event.ts && event.ts <= session.last)
        yield event;
    }
  }
  book.enrichment = await countTopics(guarded, events());
  const path = out ?? join7(dirname7(stats2[0] ?? collectPath(year)), "yearbook.json");
  await mkdir4(dirname7(path), { recursive: true, mode: 448 });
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
  const options2 = (source5) => ({
    year,
    labels,
    onWarn: (message) => builder.warn(message),
    onCoverage: (coverage2) => builder.setCoverage(source5, coverage2),
    onProgress: (files) => console.error(`${source5}: ${files} files`)
  });
  for await (const event of claudeCodeEvents(claudeDir, options2("claude-code"))) builder.add(event);
  for await (const event of codexEvents(codexDir, options2("codex"))) builder.add(event);
  if (roots) {
    for await (const event of gitEvents(roots, args.gitEmails, { year, labels, onWarn: (message) => builder.warn(message) })) builder.add(event);
  }
  const raw = builder.result();
  const tip = raw.coverage["claude-code"] && await needsCleanupTip(claudeDir, builder);
  const path = await saveStats(raw, args.out, "collect");
  const sources = Object.entries(raw.coverage);
  console.error("Sources: " + sources.length);
  for (const [source5, dates] of sources) {
    const transcript2 = dates.transcriptFrom ? ` (transcripts from ${dates.transcriptFrom})` : "";
    console.error(`${source5}: ${dates.from} to ${dates.to}${transcript2}`);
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
