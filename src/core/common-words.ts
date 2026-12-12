// Frequent lowercase words from Jane Austen's Pride and Prejudice and Arthur Conan Doyle's
// The Adventures of Sherlock Holmes (public domain, Project Gutenberg #1342 and #1661).
// Top 3,200 by combined frequency, with abbreviations pruned and everyday development terms added.
const common = new Set(`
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
`.trim().split(/\s+/))

export function commonProject(label: string) {
  const tokens = label.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .toLowerCase().split(/[-_./\s]+/).filter(Boolean)
  return tokens.length > 0 && tokens.every(token => common.has(token))
}
