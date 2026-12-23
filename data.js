/* Sample dataset for the lifecycle map.
   Northwind is an invented company that sells fridge and cold-room temperature sensors. Every name,
   count, rule, email and date below was written for this repo. Replace this file to map your own funnel.
   Loaded as a plain script so the page opens from file://; also exported for the Node tests. */

/* ---------------- settings ---------------- */
const APP = { title:"Lead Lifecycle Map", company:"Northwind", store:"nw-lifecycle", snap:"2 Feb 2026", passLabel:"75 points", home:"r_ready", scoredFlow:"team" };

/* one colour per product line; css is the custom property in style.css, match finds the line in free text */
const LINES = {
  kit:  {label:"Kitchens",     css:"var(--bu-kit)",  match:/kitchen|restaurant|cater/i},
  clin: {label:"Clinics",      css:"var(--bu-clin)", match:/clinic|pharmac|\blab/i},
  fleet:{label:"Fleets",       css:"var(--bu-fleet)",match:/fleet|van\b|delivery|route/i},
  inst: {label:"Installers",   css:"var(--bu-inst)", match:/installer/i},
  shop: {label:"Starter kits", css:"var(--bu-shop)", match:/starter|\bkit\b|online store/i},
  all:  {label:"All product lines", css:"var(--stage)"},
};

/* ---------------- counts (invented) ---------------- */
const COUNTS = { fresh:52410, freshOld:31870, curious:6214, curiousQuiet:2987, ready:412, talks:1038, install:356, customer:9805, parked:11733, parkedOld:3401, closedPerson:3920, closedCompany:611, side:274, fitPool:17260 };
const MAIL = { New:58902, Customer:9211, "In talks":2245, Curious:1167, Ready:530 };
const DB_VIEW = {
  status:[["New",COUNTS.fresh,"muted"],["Parked",COUNTS.parked,"risk"],["Customer",COUNTS.customer,"play"],["Curious",COUNTS.curious,"stage"],["Closed out: person",COUNTS.closedPerson,"risk"],["In talks",COUNTS.talks,"stage"],["Closed out: company",COUNTS.closedCompany,"risk"],["Ready",COUNTS.ready,"stage"],["Order placed",COUNTS.install,"stage"],["Side statuses",COUNTS.side,"muted"]],
  mail:Object.entries(MAIL).map(([l,n])=>[l,n,l==="New"?"muted":l==="Customer"?"play":"stage"]),
  sync:{total:MAIL.Customer, rows:[["Customer",7480,"stage"],["Parked",1102,"risk"],["Closed out",214,"risk"],["Anything else",415,"muted"]],
    note:"Of the contacts HubSpot calls Customer, the bars show what the CRM calls them. Two in ten are no longer customers.",
    other:{n:1890, text:"contacts who are In talks in the CRM still show as New in HubSpot, so the new-lead series keeps emailing them."}},
  ages:[["New",COUNTS.freshOld,COUNTS.fresh-COUNTS.freshOld,"added more than 18 months ago"],["Parked",COUNTS.parkedOld,COUNTS.parked-COUNTS.parkedOld,"parked more than 9 months ago"],["Curious",COUNTS.curiousQuiet,COUNTS.curious-COUNTS.curiousQuiet,"no activity for 120 days"]],
};

/* ---------------- flow diagram and stage explorer ---------------- */
const MAP_SIZE = {w:2340,h:1165};
const COLS = [
  {x:0,w:230,label:"Attract"},{x:230,w:470,label:"Score"},{x:700,w:470,label:"Wake up"},{x:1170,w:470,label:"Quote"},
  {x:1640,w:230,label:"Install"},{x:1870,w:230,label:"Use"},{x:2100,w:240,label:"Renew"}
];
const OWNERS = [{x:0,w:1170,label:"Marketing"},{x:1170,w:470,label:"Sales"},{x:1640,w:700,label:"Field service · Support"}];
const LANES = [{y:60,h:110,label:"SIGNALS"},{y:196,h:208,label:"LIFECYCLE"},{y:430,h:160,label:"SIDE EXITS"},{y:640,h:160,label:"PROGRAMS (AND MISSING ONES)"},{y:830,h:275,label:"SERIES TRACKS"}];
const CORE_Y = 300;
const XLANES = [{label:"Signals",ys:[115]},{label:"Lifecycle",ys:[CORE_Y]},{label:"Side exits",ys:[510]},{label:"Programs",ys:[720]},{label:"Asleep segments",ys:[990,1066]}];
const PATHS = [["funnel","New-lead funnel"],["loops","Parked and small-site loops"],["asleep","Waking up quiet contacts"],["customer","Customer path"]];

/* kind: stage | entry | exit | program | missing | segment. track:true nodes sit in the tracks row. */
const NODES = [
  {id:"src_lists",kind:"entry",x:345,y:115,label:"Lead sources",sub:"Site · trade shows · referrals",def:"Where records start: guide downloads, trade show badge scans, phone calls to the counter and names passed on by installers.",entry:"A form, scan or call creates a contact.",exit:"The record is saved as New.",owner:"Marketing",groups:["funnel"]},
  {id:"src_sites",kind:"entry",x:580,y:115,label:"Site signals",sub:"Copied to each contact",def:"News about a location rather than a person: a new branch opening, a food safety visit, a warranty about to end on old fridges. Everyone we know at the address gets it on their record. It only picks audiences.",entry:"A signal is recorded against a site.",exit:"Contacts at the site join the matching audience.",owner:"Marketing",groups:["funnel"],scoring:"Not scored. Audiences only."},
  {id:"l_person",kind:"entry",x:815,y:115,label:"Contact listeners",sub:"Clicks · visits · calls",def:"Things a quiet person might do: open the sizing calculator, come back to the site, call the counter or sign up for an open house.",entry:"An asleep contact does any of these.",exit:"The contact moves to Stirring.",owner:"Marketing",groups:["loops","asleep"]},
  {id:"l_site",kind:"entry",x:1050,y:115,label:"Site listeners",sub:"Openings · inspections",def:"Things that happen to the place a quiet contact works: a new branch, a failed fridge logged by an installer, or a colleague asking for a quote.",entry:"A signal lands on the contact's site.",exit:"Contacts there join a themed audience. Their score doesn't change.",owner:"Marketing",groups:["loops","asleep"],scoring:"Not scored. Audiences only."},
  {id:"src_score",kind:"entry",x:1285,y:115,label:"Score reaches 75",sub:"Built from actions",def:"Contacts at sites that fit collect points for what they do. At 75 points they are handed to a rep.",entry:"Fits a product line and reaches 75 points.",exit:"Status changes to Ready.",owner:"Marketing",groups:["funnel"],count:"118 last month",scoring:"See the Scoring tab."},
  {id:"src_hand",kind:"entry",x:1520,y:115,label:"Quote and trial requests",sub:"Straight to a rep, or fit first",def:"Two kinds of request, each worth 75 points at once. A quote request or booked site visit goes straight to a rep. A loan-sensor trial goes to a rep if the site fits, and to the online store if it doesn't.",entry:"Quote form, booked visit or trial form.",exit:"Quote: Ready. Trial: Ready if the site fits, starter kit if not.",owner:"Marketing → Sales",groups:["funnel"],scoring:"75 points in one go."},

  {id:"anyone",kind:"stage",x:115,y:300,label:"Everyone",sub:"Known and unknown visitors",def:"Anyone who sees the site, a stand at a show or a sensor in someone else's kitchen.",entry:"Any contact with the brand.",exit:"Gives a name → New.",owner:"Marketing",groups:["funnel"],programs:["g_ads"]},
  {id:"fresh",kind:"stage",x:345,y:300,label:"New",sub:"Known, nothing scored yet",count:COUNTS.fresh,def:"We have a name and a way to reach them, but they haven't done anything that earns points.",entry:"Record created.",exit:"First scored action → Curious.",owner:"Marketing",groups:["funnel"],scoring:"Earns points if the site fits.",programs:["g_series"]},
  {id:"curious",kind:"stage",x:580,y:300,label:"Curious",sub:"Has earned some points",count:COUNTS.curious,def:"Has done at least one thing that earns points. About half have been quiet for four months.",entry:"First scored action.",exit:"75 points → Ready. Site too small → starter kit.",owner:"Marketing",groups:["funnel","loops"],scoring:"Earns points if the site fits.",programs:["g_series","g_show"]},
  {id:"asleep",kind:"stage",x:815,y:300,label:"Asleep",sub:"Fits, but quiet",count:"Segment",def:"Contacts at sites that fit who have done nothing for 120 days, plus parked contacts whose pause has ended. This is a segment that sits over the status field, not a status.",entry:"120 days without a scored action, or a pause that has ended.",exit:"A listener fires → Stirring. Ten quiet months → Stop sending.",owner:"Marketing",groups:["loops","asleep"],scoring:"Still earns points.",programs:["g_wake"]},
  {id:"stirring",kind:"stage",x:1050,y:300,label:"Stirring",sub:"A listener fired",def:"A quiet contact did something, or something happened at their site. They get closer follow-up for 60 days.",entry:"A contact or site listener fires.",exit:"75 points → Ready. Quiet for 60 days → Asleep.",owner:"Marketing",groups:["loops","asleep","funnel"],scoring:"Earns points as usual."},
  {id:"ready",kind:"stage",x:1285,y:300,label:"Ready",sub:"75 points or a request",count:COUNTS.ready,def:"Has enough points, or asked for a quote. Assigned to the rep who covers their postcode.",entry:"75 points, or a quote or visit request.",exit:"Rep calls back → In talks. Site too small → starter kit. Wrong time → Parked.",owner:"Marketing → Sales",groups:["funnel","loops"],scoring:"Score held. Back to 0 if parked.",programs:["g_routing"]},
  {id:"talks",kind:"stage",x:1520,y:300,label:"In talks",sub:"Visit · sizing · quote",count:COUNTS.talks,def:"A rep has spoken to them and is sizing the job. Covers the site visit, the written quote and any changes to it.",entry:"The rep logs a first conversation.",exit:"Signs → Order and install. Not now → Parked. Can't help → Closed out.",owner:"Sales",groups:["funnel","loops"],scoring:"No points.",programs:["g_calls"]},
  {id:"install",kind:"stage",x:1755,y:300,label:"Order and install",sub:"Goal: first reading",count:COUNTS.install,def:"Order signed, sensors on the way or being fitted. Done when every sensor has sent a reading.",entry:"Signed order.",exit:"All sensors reporting → In use. Ten days without a reading → Stuck in set-up.",owner:"Field service",groups:["funnel","customer"],programs:["g_setup"]},
  {id:"using",kind:"stage",x:1985,y:300,label:"In use",sub:"Goal: weekly report opened",count:COUNTS.customer,def:"Sensors are reporting and someone looks at the weekly report.",entry:"Every sensor has sent a reading.",exit:"Plan renews → Renewed. Readings stop → Going quiet.",owner:"Support",groups:["customer"],programs:["g_report"]},
  {id:"renewed",kind:"stage",x:2220,y:300,label:"Renewed",sub:"Goal: a second site",def:"Kept the monitoring plan for another year. The best time to ask about other sites and referrals.",entry:"Plan renewed.",exit:"Refers someone, adds a site, or starts to leave.",owner:"Support",groups:["customer"],programs:[]},

  {id:"smallfit",kind:"exit",x:580,y:510,label:"Small site",sub:"Better off with a kit",def:"One or two fridges. A site visit costs more than the order, so these buy a starter kit online.",entry:"Fails the fit check, or a rep says the job is too small.",exit:"Starter-kit series → buys online.",owner:"Marketing",groups:["loops","funnel"],programs:["g_kit"]},
  {id:"stopped",kind:"exit",x:815,y:510,label:"Stop sending",sub:"Ten quiet months",def:"No reaction to anything for ten months. Email stops so the sending domain keeps its good name; site listeners stay on.",entry:"Ten months asleep.",exit:"A site listener can still wake them.",owner:"Marketing",groups:["asleep"]},
  {id:"parked",kind:"exit",x:1285,y:510,label:"Parked",sub:"45-day pause, then scores again",count:COUNTS.parked,def:"Not now. The rep picks a reason, the score goes to 0 and nothing scores for 45 days. Lost quotes land here too.",entry:"From Ready or In talks.",exit:"Pause ends → Asleep.",owner:"Sales → Marketing",groups:["loops"],scoring:"Paused for 45 days.",programs:["g_parked"]},
  {id:"closedout",kind:"exit",x:1520,y:510,label:"Closed out",sub:"Person or company",count:COUNTS.closedPerson+COUNTS.closedCompany,def:"Not someone we can sell to: wrong country, student project, competitor, or the business has shut.",entry:"From Ready or In talks.",exit:"Stays here.",owner:"Sales",groups:["loops"],scoring:"Set to 0 and left there."},
  {id:"stuck",kind:"exit",x:1755,y:510,label:"Stuck in set-up",sub:"No reading after ten days",def:"Sensors delivered but at least one has never sent a reading. Usually the gateway is too far from the fridge.",entry:"Ten days after delivery with a silent sensor.",exit:"First reading → In use.",owner:"Field service",groups:["customer"],programs:["g_setup"]},
  {id:"quiet",kind:"exit",x:1985,y:510,label:"Going quiet",sub:"Readings stopped",def:"A sensor that used to report has stopped, or nobody has opened a report for six weeks.",entry:"24 hours without a reading, or six weeks without an open.",exit:"Readings resume → In use.",owner:"Support",groups:["customer"],programs:["g_offline"]},
  {id:"leaving",kind:"exit",x:2220,y:510,label:"Leaving",sub:"Plan not renewed",def:"The plan has ended or the customer has asked how to cancel.",entry:"Cancel request, or 14 days past the renewal date.",exit:"Renews → Renewed.",owner:"Support",groups:["customer"],programs:[]},

  {id:"p_series",kind:"program",x:345,y:720,label:"New-lead series",sub:"5 tracks · lines below",def:"The always-on email series for people who aren't talking to a rep yet. Which track someone gets depends on their product line and the size of the site.",owner:"Marketing",groups:["funnel","loops"],prog:true,showTracks:true},
  {id:"p_wake",kind:"missing",x:1050,y:720,label:"Wake-up plays",sub:"Proposed",def:"Offers and prompts for quiet contacts: open-house invitations, the sizing calculator and a check on old thermometers. Nothing runs here today.",owner:"Marketing",groups:["asleep"]},
  {id:"p_calls",kind:"program",x:1285,y:720,label:"Rep call lists",sub:"Rebuilt each morning",def:"A daily list for each rep, sorted by points and by how long the contact has waited.",owner:"Sales",groups:["funnel"],prog:true},
  {id:"m_quotes",kind:"missing",x:1520,y:720,label:"Lost-quote follow-up",sub:"Missing",def:"No program contacts people whose quote was turned down.",owner:"Nobody yet",groups:["loops"]},
  {id:"p_setup",kind:"program",x:1755,y:720,label:"Set-up emails",sub:"Customer.io · 4 emails",def:"Four emails that take a new customer from delivery to a first reading.",owner:"Support",groups:["customer"],prog:true},
  {id:"p_offline",kind:"program",x:1985,y:720,label:"Silent-sensor alerts",sub:"Customer.io · sent by event",def:"An email when a sensor stops reporting, and another three days later if it's still silent.",owner:"Support",groups:["customer"],prog:true},
  {id:"m_refer",kind:"missing",x:2220,y:720,label:"Referral program",sub:"Missing",def:"Customers recommend us to other sites, but nothing asks for it or thanks them.",owner:"Nobody yet",groups:["customer"]},

  {id:"t_kit",kind:"program",track:true,phase:1,x:100,y:895,label:"Kitchen track",sub:"1,284 active now",def:"Series for restaurants, caterers and food halls.",owner:"Marketing",groups:["funnel"],prog:true},
  {id:"t_clin",kind:"program",track:true,phase:1,x:290,y:895,label:"Clinic track",sub:"463 active now",def:"Series for clinics, labs and pharmacies.",owner:"Marketing",groups:["funnel"],prog:true},
  {id:"t_fleet",kind:"program",track:true,phase:1,x:480,y:895,label:"Fleet track",sub:"207 active now",def:"Series for refrigerated delivery fleets.",owner:"Marketing",groups:["funnel"],prog:true},
  {id:"t_quiz",kind:"program",track:true,phase:1,x:670,y:895,label:"Which-line quiz",sub:"951 active now",def:"Short series that asks what someone needs to keep cold.",owner:"Marketing",groups:["funnel"],prog:true},
  {id:"t_small",kind:"program",track:true,phase:1,x:860,y:895,label:"Starter-kit track",sub:"2,038 active now",def:"Series for small sites. Points to the online store, never to a rep.",owner:"Marketing",groups:["funnel","loops"],prog:true},

  {id:"s_curious",kind:"segment",x:815,y:990,label:"Curious, gone quiet",sub:"2,987 · 120+ days",def:"Asleep segment. Offer the sizing calculator first, since it takes two minutes and earns points.",listenC:"Return visit · calculator use",listenA:"New branch opening",owner:"Marketing",groups:["asleep"]},
  {id:"s_parked",kind:"segment",x:1050,y:990,label:"Parked, pause over",sub:"By reason parked",def:"Asleep segment. The first email answers the reason the rep recorded.",listenC:"Pricing page visit · call to the counter",listenA:"Fridge warranty ending",owner:"Marketing",groups:["asleep"]},
  {id:"s_quotes",kind:"segment",x:815,y:1066,label:"Quote turned down",sub:"6+ months ago",def:"Asleep segment. Tell them what has changed since the quote and offer to refresh it.",listenC:"Opens the old quote",listenA:"Colleague asks for a quote",owner:"Marketing",groups:["asleep"]},
  {id:"s_past",kind:"segment",x:1050,y:1066,label:"Past customers",sub:"Plan ended",def:"Asleep segment. Their old sensors still work, so restarting costs them only the plan.",listenC:"Signs in to the app",listenA:"Inspection logged at the site",owner:"Support",groups:["asleep"]},
];

/* what the email tool shows for the same people; plain text plus <b> only */
const NODE_MAIL_NOTES = {
  fresh:`Stage <b>New</b>: ${MAIL.New.toLocaleString("en-US")} contacts.`,
  curious:`Stage <b>Curious</b>: only ${MAIL.Curious.toLocaleString("en-US")}. The rest still show as New.`,
  ready:`Stage <b>Ready</b>: ${MAIL.Ready.toLocaleString("en-US")}.`,
  talks:`Stage <b>In talks</b>: ${MAIL["In talks"].toLocaleString("en-US")}, some of them long since parked.`,
  using:`Stage <b>Customer</b>: ${MAIL.Customer.toLocaleString("en-US")}.`,
};

/* [from, to, label, style, options]. style: solid | fast | back | play | dashed */
const EDGES = [
  ["anyone","fresh","gives a name","solid"],
  ["src_lists","fresh","creates record","solid"],
  ["fresh","curious","first points","solid"],
  ["curious","ready","fits + 75 points","solid",{bend:-118}],
  ["src_score","ready","","fast"],
  ["src_hand","ready","quote request","fast",{v:true}],
  ["src_sites","curious","","fast"],
  ["curious","asleep","quiet 120 days","back"],
  ["asleep","stirring","listener fires","solid"],
  ["stirring","ready","75 points","solid"],
  ["l_person","stirring","","fast",{v:true}],
  ["l_site","stirring","","fast"],
  ["asleep","stopped","ten quiet months","back"],
  ["stirring","p_wake","plays","dashed"],
  ["parked","asleep","pause over","back",{v:true,k:50,tox:40,lt:.35}],
  ["ready","talks","rep calls","solid"],
  ["talks","install","signs","solid"],
  ["install","using","first reading","solid"],
  ["using","renewed","renews","solid"],
  ["curious","smallfit","too small","back"],
  ["ready","smallfit","too small","back",{v:true,k:60,lt:.12}],
  ["ready","parked","","back"],
  ["talks","parked","not now","back"],
  ["talks","closedout","can't help","back"],
  ["install","stuck","","back"],
  ["using","quiet","","back"],
  ["renewed","leaving","","back"],
  ["fresh","p_series","no points yet","play"],
  ["parked","p_calls","","play"],
  ["closedout","m_quotes","","dashed"],
  ["stuck","p_setup","","play"],
  ["quiet","p_offline","","play"],
  ["leaving","m_refer","","dashed"],
  ["smallfit","t_small","","play",{v:true}],
  ["p_series","t_kit","","play",{v:true}],
  ["p_series","t_clin","","play",{v:true}],
  ["p_series","t_fleet","","play",{v:true}],
  ["p_series","t_quiz","","play",{v:true}],
  ["p_series","t_small","","play",{v:true}],
];

const SERIES_NAME = "New-lead series · 5 tracks";
const TRACKS = [
  {id:"t_kit",name:"Kitchen track",aud:"6,120 people so far",rule:"Restaurants, caterers and food halls with three or more fridges",src:"confirmed",status:"Finished 4,836 · Active 1,284",active:1284},
  {id:"t_clin",name:"Clinic track",aud:"1,905 people so far",rule:"Anyone who stores medicine or samples",src:"confirmed",status:"Finished 1,442 · Active 463",active:463},
  {id:"t_fleet",name:"Fleet track",aud:"812 people so far",rule:"Businesses with refrigerated vans",src:"confirmed",status:"Finished 605 · Active 207",active:207},
  {id:"t_quiz",name:"Which-line quiz",aud:"3,377 people so far",rule:"Product line not known yet",src:"inferred",status:"Finished 2,426 · Active 951",active:951},
  {id:"t_small",name:"Starter-kit track",aud:"9,460 people so far",rule:"One or two fridges",src:"confirmed",status:"Finished 7,422 · Active 2,038",active:2038},
];

const PROGRAMS = [
  {id:"g_series",name:"New-lead series (5 tracks)",sys:"HubSpot",type:"Email series",stage:"p_series",aud:"4,943 active now",status:"Running",tracks:true},
  {id:"g_ads",name:"Site visitor ads",sys:"Ad platform",type:"Paid",stage:"anyone",aud:"All site visitors",status:"Running"},
  {id:"g_show",name:"Show follow-ups",sys:"HubSpot",type:"Event email",stage:"curious",aud:"Badge scans",status:"Running"},
  {id:"g_kit",name:"Starter-kit track",sys:"HubSpot",type:"Email series",stage:"smallfit",aud:"2,038 active now",status:"Running"},
  {id:"g_wake",name:"Wake-up plays by asleep segment",sys:"HubSpot",type:"Email",stage:"asleep",aud:"Four segments",status:"Proposed"},
  {id:"g_routing",name:"Rep assignment by postcode",sys:"CRM",type:"Routing",stage:"ready",aud:"Every Ready contact",status:"Running"},
  {id:"g_calls",name:"Rep call lists",sys:"CRM",type:"Call list",stage:"talks",aud:"22 reps",status:"Running"},
  {id:"g_parked",name:"Parked check-in",sys:"HubSpot",type:"Email series",stage:"parked",aud:"61 people",status:"Low volume"},
  {id:"g_setup",name:"Set-up emails",sys:"Customer.io",type:"Email series",stage:"install",aud:"New customers",status:"Running"},
  {id:"g_pairing",name:"App pairing series",sys:"Customer.io",type:"Email series",stage:"install",aud:"New kit buyers",status:"Draft"},
  {id:"g_report",name:"Weekly temperature report",sys:"Customer.io",type:"Service email",stage:"using",aud:"All customers",status:"Running"},
  {id:"g_offline",name:"Silent-sensor alerts",sys:"Customer.io",type:"Triggered email",stage:"quiet",aud:"Sent by event",status:"Running"},
  {id:"g_winter",name:"Winter check series",sys:"HubSpot",type:"Seasonal email",stage:"fresh",aud:"0",status:"Stopped"},
  {id:"g_renewal",name:"Renewal letter",sys:"CRM",type:"Post",stage:"renewed",aud:"0",status:"Empty"},
];

const GAPS = [
  {id:"x_sleep",sev:"high",title:"Nobody follows up with quiet contacts",nodes:["asleep","stirring","p_wake"],ev:"2,987 Curious contacts have done nothing for 120 days. They fit, and no program is built for them.",ideas:["Invite each quiet contact to the nearest open house","Send the sizing calculator with their site type already chosen","Stop email after ten quiet months and leave site listeners on"]},
  {id:"x_sync",sev:"high",title:"The email tool and the CRM disagree",nodes:["talks","using"],ev:"1,731 contacts marked Customer in HubSpot aren't customers in the CRM, and 1,890 people In talks still get new-lead emails.",ideas:["Copy the CRM status into HubSpot every hour and build lists from that","Take anyone In talks out of the new-lead series the same day"]},
  {id:"x_quotes",sev:"high",title:"A turned-down quote is the end of the story",nodes:["parked","m_quotes"],ev:"Reps record why a quote was lost, but nothing uses the reason.",ideas:["Offer to refresh the quote after six months","Send a cheaper layout when the reason was price"]},
  {id:"x_parked",sev:"med",title:"The parked series reaches almost no one",nodes:["parked","p_calls"],ev:"61 people are in it and 11,733 are parked. The entry rule only looks at one of six reasons.",ideas:["Add the other five reasons to the entry rule","Give reps a monthly list of parked contacts who came back to the site"]},
  {id:"x_small",sev:"med",title:"Small sites reach a rep before the store",nodes:["smallfit","ready"],ev:"About one in six Ready contacts is handed back as too small.",ideas:["Ask for the number of fridges on the quote form","Show the starter kit on the thank-you page when the answer is one or two"]},
  {id:"x_silent",sev:"med",title:"Stuck set-ups wait for the customer to call",nodes:["stuck","p_setup"],ev:"The set-up emails run on days, not on readings, so a silent sensor changes nothing.",ideas:["Send a gateway placement guide when a sensor hasn't reported by day 3","Open a support ticket on day 10"]},
  {id:"x_renew",sev:"med",title:"Renewal is one letter that nobody receives",nodes:["renewed","leaving"],ev:"The renewal letter has no one on its list. Support finds out when a plan has already ended.",ideas:["Email a year in readings 40 days before the plan ends","Call customers with more than ten sensors"]},
  {id:"x_refer",sev:"low",title:"No referral program",nodes:["renewed","m_refer"],ev:"Installers say customers recommend us, but there is no way to record or thank them.",ideas:["Give a free month for each referred site","Add a referred-by field to the quote form"]},
  {id:"x_side",sev:"low",title:"Side statuses hide real stages",nodes:["fresh"],ev:"274 contacts have a status like On hold or Check address that doesn't say where they are.",ideas:["Move side statuses into their own field"]},
];

/* ---------------- alignment tab ---------------- */
const STAGE_COLS = [
  {k:"anyone",h:"Everyone"},{k:"fresh",h:"New"},{k:"curious",h:"Curious"},{k:"asleep",h:"Asleep"},{k:"ready",h:"Ready"},{k:"talks",h:"In talks"},
  {k:"install",h:"Install"},{k:"using",h:"In use"},{k:"renewed",h:"Renewed"},{k:"parked",h:"Parked"},{k:"closedout",h:"Closed out"},{k:"smallfit",h:"Small site"}
];
/* a leading "?" marks a cell that still needs confirming */
const MATRIX = [
  ["CRM status",{fresh:"New",curious:"Curious",asleep:"Curious or Parked",ready:"Ready",talks:"In talks",install:"Order placed",using:"Customer",renewed:"Customer",parked:"Parked",closedout:"Closed out",smallfit:"New, small-site flag"}],
  ["HubSpot stage",{fresh:"New",curious:"Curious",asleep:"Keeps last stage",ready:"Ready",talks:"In talks",install:"Customer",using:"Customer",renewed:"Customer",parked:"Keeps last stage",closedout:"Keeps last stage"}],
  ["Proposed CRM status",{fresh:"New",curious:"Curious",asleep:"No change",ready:"Ready: called / not called",talks:"Visit booked, then Quoted",install:"Installing",using:"In use",renewed:"In use",parked:"Parked",closedout:"Closed out",smallfit:"Store"}],
  ["What sales calls it",{ready:"Fresh name",talks:"Live job",install:"Booked job",parked:"Not yet",closedout:"Dead"}],
  ["What support calls it",{install:"Fitting",using:"Reporting",renewed:"Second year"}],
  ["Rep assignment",{ready:"By postcode",talks:"?Same rep keeps it",parked:"?Released after the pause"}],
  ["Earns points?",{fresh:"If the site fits",curious:"If the site fits",asleep:"If the site fits",ready:"Held",talks:"No",parked:"After 45 days",closedout:"No"}],
  ["Owner",{anyone:"Marketing",fresh:"Marketing",curious:"Marketing",asleep:"Marketing",ready:"Marketing → Sales",talks:"Sales",install:"Field service",using:"Support",renewed:"Support",parked:"Marketing",closedout:"Sales",smallfit:"Marketing"}],
];
/* rows filled from the counts at render time: [row label, {stage: number}] */
const MATRIX_COUNTS = ["Contacts today",{fresh:COUNTS.fresh,curious:COUNTS.curious,ready:COUNTS.ready,talks:COUNTS.talks,install:COUNTS.install,using:COUNTS.customer,parked:COUNTS.parked,closedout:COUNTS.closedPerson+COUNTS.closedCompany}];
const ACTIONS = [["Record a visit","No status shows that a site visit is booked. Set one when the visit goes in the diary."],["Release parked contacts","Clear the rep's name when the 45-day pause ends."],["Agree one word for Ready","Sales, marketing and support each use a different one."],["Side statuses","Decide which of the four can be deleted."]];
const PROPOSED = ["New","Curious","Ready: not called","Ready: called","Visit booked","Quoted","Installing","In use","Parked","Closed out","Store"];
const PROPOSED_NOTE = "What changes: Ready splits by whether a rep has called, In talks splits into the visit and the quote, and small sites get their own status.";

/* ---------------- scoring tab ---------------- */
const TIERS = [
  {pts:75,note:"No fit check",items:"Quote request, site visit booked"},
  {pts:75,note:"Site must fit",items:"Loan-sensor trial request"},
  {pts:50,note:"In person",items:"Open house attended, live demo at a show"},
  {pts:30,note:"Buying signs",items:"Pricing page, sizing calculator finished"},
  {pts:12,note:"Reading",items:"Guide or checklist download, four or more pages in a week"},
  {pts:4,note:"Light touch",items:"Badge scan, open house sign-up"},
];
const SCORING_RULES = {
  eyebrow:"Scoring model · version 3", who:[["Status","New, Curious or Parked once the pause ends. Nothing scores from Ready onward."],["Fit","The site must fit a product line. Quote requests skip this."],["Pause","45 days after a contact is parked."],["Who can score today",`${COUNTS.fitPool.toLocaleString("en-US")} contacts work at a site that fits.`]],
  decay:["Score loses a fifth every two weeks without activity","Back to 0 when parked or closed out","Never below 0 or above 150"],
  after:"Contacts who reach 75 go on the rep's call list the next morning, with their last three actions beside their name.",
};
const BEHAVIORS = [
  ["Quote request","Site form","75","Live",""],["Site visit booked","Calendar","75","Live",""],["Loan-sensor trial","Site form","75","Live","Needs a fit check"],
  ["Open house attended","Sign-in sheet","50","Live",""],["Live demo at a show","Badge scanner","50","Live",""],["Sizing calculator finished","Site","30","Live",""],
  ["Pricing page","Site","30","Live",""],["Guide download","Site form","12","Live",""],["Four or more pages in a week","Site","12","Live",""],["Badge scan","Badge scanner","4","Live",""],
  ["Call to the counter","Phone system","","Open question","Calls aren't matched to contacts yet"],["Ad view","Ad platform","X","Excluded","Seeing an ad isn't an action"],["Newsletter open","HubSpot","X","Excluded","Mail apps open emails on their own"],["Product review read","Site","5","Proposed",""],["Past customer","CRM","","Signal","A fact about them, not something they did"],
];
const SIGNALS = [["New branch opening","Public notices","Invite to an open house nearby"],["Food safety visit logged","Public register","Send the record-keeping checklist"],["Fridge warranty ending","Installer notes","Offer a sensor with the new fridge"],["Job advert for a kitchen manager","Job boards","New-manager welcome"],["Colleague asked for a quote","CRM","Tell the rep who else is there"]];

/* ---------------- database tab ---------------- */
const SEGMENTS = [
  {t:"Can score today",n:COUNTS.fitPool,who:"New, Curious or Parked, at a site that fits",play:"The people the scoring model is for. Track how many reach 75 points each month.",tag:"Work",c:"stage"},
  {t:"Old and never active",n:COUNTS.freshOld,who:"New, added more than 18 months ago",play:"Check the address still works, then send one last offer. Stop if there's no reply.",tag:"Tidy",c:"muted"},
  {t:"Recent names",n:COUNTS.fresh-COUNTS.freshOld,who:"New, added in the last 18 months",play:"Put each one on the right track of the new-lead series.",tag:"Teach",c:"stage"},
  {t:"Curious, gone quiet",n:COUNTS.curiousQuiet,who:"Curious, no activity for 120 days",play:"Offer the sizing calculator, then the nearest open house.",tag:"Wake",c:"entry"},
  {t:"Long parked",n:COUNTS.parkedOld,who:"Parked more than 9 months ago",play:"Prices and products have changed since the last call. Say so and offer a new quote.",tag:"Refresh",c:"risk"},
  {t:"Customers",n:COUNTS.customer,who:"Sensors in use",play:"Leave out of all new-lead email. Ask about other sites after the first renewal.",tag:"Grow",c:"play"},
];

/* ---------------- segments and plays per stage (explorer) ----------------
   k: run = running today · idea = suggestion · gap = exists but empty or missing */
const SEGMAP = {
  fresh:[{l:"Product line not known",s:"no site type on file",p:"Which-line quiz",k:"run"},{l:"Kitchen, clinic or fleet",s:"three or more fridges",p:"Matching track of the new-lead series",k:"run"},{l:"One or two fridges",s:"small site",p:"Starter-kit track",k:"run",to:"smallfit"},{l:"Old and never active",s:"31,870 added 18+ months ago",p:"Address check, then one last offer",k:"idea",to:"stopped"}],
  curious:[{l:"Active in the last 120 days",s:"3,227 people",p:"Series for their product line",k:"run"},{l:"Met at a show",s:"badge scan or demo",p:"Show follow-ups",k:"run"},{l:"Quiet for 120 days",s:"2,987 people",p:"Move to Asleep and offer the calculator",k:"idea",to:"asleep"}],
  asleep:[{l:"Curious, gone quiet",s:"2,987 people",p:"Sizing calculator, then open house",k:"idea",to:"stirring"},{l:"Parked, pause over",s:"by reason parked",p:"Answer the reason they gave",k:"idea",to:"stirring"},{l:"Quote turned down",s:"6+ months ago",p:"Offer to refresh the quote",k:"idea",to:"stirring"},{l:"Past customers",s:"plan ended",p:"Restart with the sensors they own",k:"idea",to:"stirring"},{l:"Ten quiet months",s:"no listener fired",p:"Stop email",k:"idea",to:"stopped"}],
  stirring:[{l:"The person did something",s:"visit, call or click",p:"Follow up on that topic next day",k:"idea",to:"ready"},{l:"Something changed at the site",s:"audience only",p:"Themed email, no points",k:"idea",to:"ready"},{l:"Quiet again for 60 days",s:"",p:"Back to Asleep",k:"idea",to:"asleep"}],
  ready:[{l:"Asked for a quote",s:"no fit check",p:"Top of the rep's call list",k:"run",to:"talks"},{l:"Reached 75 points",s:"site fits",p:"Rep call list, with last three actions",k:"run",to:"talks"},{l:"Too small for a visit",s:"rep decides",p:"Starter-kit track",k:"run",to:"smallfit"}],
  talks:[{l:"Quote sent",s:"waiting to hear",p:"Proof for open quotes",k:"idea",to:"install"},{l:"Not now",s:"rep picks a reason",p:"Park for 45 days",k:"run",to:"parked"},{l:"Can't help",s:"",p:"Close out",k:"run",to:"closedout"}],
  parked:[{l:"In the 45-day pause",s:"nothing scores",p:"No email",k:"run"},{l:"Parked on price",s:"one of six reasons",p:"Parked check-in",k:"run",to:"asleep"},{l:"Any other reason",s:"five of six reasons",p:"No program picks these up",k:"gap",to:"asleep"}],
  smallfit:[{l:"One or two fridges",s:"home bakers, corner shops",p:"Starter-kit track",k:"run"},{l:"Handed back by a rep",s:"",p:"Store voucher the same day",k:"idea"}],
  install:[{l:"Sensors delivered",s:"",p:"Set-up emails",k:"run",to:"using"},{l:"No reading by day 3",s:"",p:"Gateway placement guide",k:"idea",to:"stuck"}],
};

/* ---------------- journey map ----------------
   Boxes: k = src | dec | stage | nurt (running series) | hub (a group of sends) | idea | out | gap.
   em = nurture | behavioral | promo. x,y are centres. node links a box to NODES for its details and count.
   sold:true means the contact is past Ready, so links in emails no longer need to earn points.
   A running series with no sends in 180 days is left off the map unless always:true. */
const JSIZE = {w:2560,h:1510,head:54};
const JCOLS = [["Arrive",180],["Fit check",420],["Product line",700],["Email series",970],["Ready · 75 points",1270],["Quote",1530],["Order & install",1800],["In use",2060],["Renew & refer",2320]];
const FLOWS = [
  {id:"team",name:"Rep-sold",y:54,h:880,css:"var(--stage)",tag:"REP-SOLD · site fits · scored to 75 · visited by a rep"},
  {id:"inst",name:"Installers",y:940,h:194,css:"var(--bu-inst)",tag:"INSTALLERS · bring jobs"},
  {id:"shop",name:"Online store",y:1150,h:352,css:"var(--bu-shop)",tag:"ONLINE STORE · small sites · no rep"},
];
const BANDS = [
  {x1:595,x2:1110,y:188,h:470,css:"var(--eng-drip)",title:"Series engine",sub:"one series per product line · click a box for its emails",subRight:128},
  {x1:595,x2:1345,y:682,h:240,css:"var(--entry)",title:"Wake-up engine",sub:"click a box for its plays"},
  {x1:595,x2:1225,y:1272,h:224,css:"var(--entry)",title:"Kit wake-up engine",sub:"click a box for its plays"},
];
const JBOX = [
  // rep-sold
  {id:"a_quote",x:180,y:90,label:"Quote requests",sub:"form · phone · booked visit",k:"stage",bu:"all",node:"src_hand"},
  {id:"a_trial",x:180,y:165,label:"Trial requests",sub:"14-day loan sensor",k:"stage",bu:"all",node:"src_hand"},
  {id:"a_guide",x:180,y:340,label:"Guide downloads",sub:"buying guides · checklists",k:"stage",bu:"all",node:"fresh",nocount:true},
  {id:"a_show",x:180,y:565,label:"Show and open-house leads",sub:"badge scans · sign-ups",k:"stage",bu:"all",node:"fresh",nocount:true},
  {id:"a_known",x:180,y:790,label:"Existing contacts",sub:"already in the CRM",k:"src",bu:"all",node:"asleep"},
  {id:"f_trial",x:420,y:165,label:"Fits?",sub:"site size · type",k:"dec",w:124,h:124},
  {id:"f_guide",x:420,y:340,label:"Fits?",sub:"site size · type",k:"dec",w:124,h:124},
  {id:"f_show",x:420,y:565,label:"Fits?",sub:"site size · type",k:"dec",w:124,h:124},
  {id:"f_known",x:420,y:790,label:"Fits?",sub:"site size · type",k:"dec",w:124,h:124},
  {id:"s_quiz",em:"nurture",x:420,y:458,w:200,label:"Which-line quiz",sub:"ends once we know the line",k:"nurt",bu:"all",node:"t_quiz"},
  {id:"l_kit",x:700,y:262,label:"Kitchens",sub:"restaurants · caterers",k:"stage",bu:"kit",info:"Restaurants, caterers and food halls that fit. They care about spoiled stock and the paperwork for inspections."},
  {id:"l_clin",x:700,y:340,label:"Clinics",sub:"labs · pharmacies",k:"stage",bu:"clin",info:"Clinics, labs and pharmacies that fit. They need a record that shows every fridge stayed in range."},
  {id:"l_fleet",x:700,y:418,label:"Fleets",sub:"refrigerated vans",k:"stage",bu:"fleet",info:"Delivery businesses with refrigerated vans. They want to know about a warm van before the customer does."},
  {id:"s_kit",em:"nurture",x:970,y:262,label:"Kitchen series",sub:"4 emails · running",k:"nurt",bu:"kit",info:"Four emails over three weeks, sent after a kitchen guide download."},
  {id:"s_clin",em:"nurture",x:970,y:340,label:"Clinic series",sub:"3 emails · running",k:"nurt",bu:"clin",info:"Three emails over two weeks, sent after a clinic guide download."},
  {id:"s_fleet",em:"nurture",x:970,y:418,label:"Fleet series",sub:"3 emails · running",k:"nurt",bu:"fleet",info:"Three emails over two weeks, sent after a fleet guide download."},
  {id:"s_winter",em:"nurture",x:970,y:484,label:"Winter check series",sub:"seasonal · last sent a year ago",k:"nurt",bu:"fleet",info:"Seasonal series for van fleets. Nothing sent in the last 180 days, so the map leaves it out."},
  {id:"s_show",em:"nurture",x:970,y:565,label:"Show follow-ups",sub:"by show and visitor type",k:"nurt",bu:"all",info:"Follow-ups for trade show leads, with a version for each show."},
  {id:"s_open",em:"nurture",x:970,y:628,label:"Open-house follow-up",sub:"new · no sends yet",k:"nurt",bu:"all",always:true,info:"Follow-up for people who came to an open house. Built and switched on, waiting for the first event."},
  {id:"r_ready",x:1270,y:340,w:210,label:"75 points · Ready",sub:"handed to a rep by postcode",k:"stage",bu:"all",node:"ready"},
  {id:"q_proof",em:"nurture",x:1530,y:215,w:210,label:"Proof for open quotes",sub:"examples · answers · savings",k:"idea",bu:"all",node:"talks",sold:true,idea:"Short emails to people with an open quote: an example site like theirs, answers to common worries, and what a spoiled fridge costs"},
  {id:"q_talk",x:1530,y:340,label:"In talks",sub:"visit · sizing · quote",k:"stage",bu:"all",node:"talks",sold:true},
  {id:"q_park",x:1450,y:490,label:"Parked",sub:"45-day pause · by reason",k:"out",bu:"all",node:"parked"},
  {id:"q_small",x:1642,y:490,w:176,label:"Too small for a visit",sub:"one or two fridges",k:"out",bu:"all",node:"smallfit",sold:true,info:"The rep looked at the job and a starter kit makes more sense. The contact moves to the online store flow with a note from the rep."},
  {id:"q_lost",x:1840,y:490,label:"Quote turned down",sub:"rep records the reason",k:"out",bu:"all",node:"parked",nocount:true,info:"The customer said no to a written quote. The reason decides which follow-up they get after the pause."},
  {id:"i_order",x:1800,y:340,label:"Order & install",sub:"until the first reading",k:"stage",bu:"all",node:"install",sold:true},
  {id:"i_nudge",em:"behavioral",x:1800,y:215,w:230,label:"Install nudges",sub:"sent by what the sensors do",k:"idea",bu:"all",node:"install",sold:true,idea:"Emails triggered by sensor events during set-up"},
  {id:"u_use",x:2060,y:340,label:"In use",sub:"reporting every hour",k:"stage",bu:"all",node:"using",sold:true},
  {id:"u_alert",em:"behavioral",x:2060,y:215,w:230,label:"Usage alerts",sub:"silent sensor · unread reports",k:"idea",bu:"all",node:"using",sold:true,idea:"Emails sent when readings stop or reports go unread, with a copy to support"},
  {id:"u_tips",em:"nurture",x:2060,y:490,w:220,label:"Care tips",sub:"monthly · by product line",k:"idea",bu:"all",node:"using",sold:true,idea:"A monthly note with one thing to check, by product line"},
  {id:"n_renew",x:2320,y:340,label:"Renew & refer",sub:"yearly plan",k:"stage",bu:"all",node:"renewed",sold:true},
  {id:"n_letter",em:"nurture",x:2320,y:215,w:230,label:"Renewal emails",sub:"a year in readings",k:"idea",bu:"all",node:"renewed",sold:true,idea:"Renewal emails built from the customer's own readings: alerts caught, hours in range and sensors that need a battery"},
  {id:"n_refer",em:"nurture",x:2320,y:490,w:220,label:"Referral program",sub:"nothing asks today",k:"gap",bu:"all",node:"m_refer",sold:true},
  {id:"w_sleep",x:700,y:800,label:"Asleep",sub:"fits · quiet for 120 days",k:"stage",bu:"all",node:"asleep"},
  {id:"w_news",em:"promo",x:970,y:730,label:"News and offers",sub:"scheduled sends",k:"hub",bu:"all",info:"Emails sent on a date to a chosen audience: open houses, new products, guides and the newsletter."},
  {id:"w_trig",em:"behavioral",x:970,y:800,label:"Action triggers",sub:"sent when someone acts",k:"hub",bu:"all",info:"Single emails sent because of something the contact just did. Each one points to an action that earns points."},
  {id:"w_why",em:"nurture",x:970,y:870,label:"Reason-based series",sub:"parked · quote turned down",k:"hub",bu:"all",info:"Series picked by the reason a rep recorded: price, timing, chose someone else, no reply, moved site or needs approval."},
  // installers
  {id:"p_join",x:180,y:1040,label:"Installer sign-ups",sub:"electricians · fridge engineers",k:"stage",bu:"inst",info:"Tradespeople who want to fit Northwind sensors for their own customers."},
  {id:"f_cert",x:420,y:1040,label:"Certified?",sub:"test passed",k:"dec",w:124,h:124},
  {id:"p_train",em:"nurture",x:700,y:1082,label:"Installer training series",sub:"5 emails · running",k:"nurt",bu:"inst",info:"Five emails that prepare an installer for the short online test."},
  {id:"p_active",x:1270,y:1040,label:"Active installer",sub:"fitted a job this quarter",k:"stage",bu:"inst",info:"Certified installers with at least one job this quarter. Each job they bring starts at Ready."},
  {id:"p_bulletin",em:"promo",x:1530,y:1040,label:"Installer bulletin",sub:"monthly",k:"hub",bu:"inst",sold:true,info:"One email a month: new parts, known faults and jobs that need an installer."},
  {id:"p_lapsed",x:1800,y:1040,label:"Quiet installer",sub:"no job for 90 days",k:"out",bu:"inst",info:"Certified, but no job for 90 days."},
  {id:"p_check",em:"behavioral",x:2060,y:1040,w:230,label:"Installer check-in",sub:"proposed",k:"idea",bu:"inst",sold:true,idea:"Ask quiet installers what's in the way and share open jobs near them"},
  // online store
  {id:"o_lead",x:700,y:1200,label:"Starter-kit lead",sub:"one or two fridges",k:"stage",bu:"shop",node:"smallfit"},
  {id:"o_series",em:"nurture",x:970,y:1200,label:"Starter-kit series",sub:"3 emails · running",k:"nurt",bu:"shop",node:"t_small"},
  {id:"o_buyer",x:1530,y:1200,label:"Kit buyer",sub:"ordered online",k:"stage",bu:"shop",info:"Bought a starter kit from the online store. No rep and no engineer, so email does all of the set-up help."},
  {id:"o_setup",em:"nurture",x:1800,y:1175,label:"Kit set-up series",sub:"4 emails · Customer.io",k:"nurt",bu:"shop",node:"p_setup"},
  {id:"o_pair",em:"nurture",x:1800,y:1238,slim:true,label:"App pairing series",sub:"Customer.io · draft",k:"idea",bu:"shop",node:"install",idea:"Finish the app pairing series"},
  {id:"o_live",x:2060,y:1200,label:"Kit online",sub:"first reading sent",k:"stage",bu:"shop",info:"The kit has sent a reading and the app is paired."},
  {id:"o_stall",x:2060,y:1330,label:"Not connected",sub:"ten days, no reading",k:"out",bu:"shop",node:"stuck"},
  {id:"o_rescue",em:"behavioral",x:2060,y:1425,w:230,label:"Connection help",sub:"by the step they stopped at",k:"idea",bu:"shop",node:"stuck",idea:"Emails chosen by the set-up step the buyer stopped at"},
  {id:"o_more",em:"behavioral",x:2320,y:1200,label:"Second-sensor offers",sub:"running · more plays",k:"nurt",bu:"shop",info:"Offers for kit owners who have room for another sensor."},
  {id:"o_fade",x:2320,y:1330,label:"Sensor gone silent",sub:"24 hours, no reading",k:"out",bu:"shop",node:"quiet",info:"A kit that used to report and has stopped."},
  {id:"o_back",em:"behavioral",x:2320,y:1425,label:"Reconnect emails",sub:"running · more plays",k:"nurt",bu:"shop",node:"p_offline",info:"An email when a sensor goes silent and another after three days."},
  {id:"k_sleep",x:700,y:1385,label:"Asleep, small site",sub:"quiet for 120 days",k:"stage",bu:"shop",info:"Contacts at small sites who have gone quiet. They skip the starter-kit series, which is for new names."},
  {id:"k_news",em:"promo",x:970,y:1315,label:"Store offers",sub:"seasonal · bundles",k:"hub",bu:"shop",info:"Scheduled offers from the online store."},
  {id:"k_trig",em:"behavioral",x:970,y:1385,label:"Store triggers",sub:"basket · stock · price",k:"hub",bu:"shop",info:"Emails sent by something a visitor did in the store."},
  {id:"k_why",em:"nurture",x:970,y:1455,label:"Second-chance series",sub:"handed back · never bought",k:"hub",bu:"shop",info:"For contacts a rep handed back, or who read the series and didn't buy."},
];

/* Journey lines. path: "L" "R" "T" "B" = side of the box at that end; [x,y] = a corner; a bare number = a vertical run at that x.
   A line colour of "auto" uses the from-box's product line. */
const fromEach = (ids,fn) => ids.map(fn);
const JLINES = [
  {f:"a_quote",t:"r_ready",label:"quote · no fit check",path:["R",[1270,90],"T"],lp:[700,90]},
  {f:"a_trial",t:"f_trial",path:["R","L"]},
  {f:"f_trial",t:"r_ready",label:"fits",path:["R",[540,165],[540,128],[1270,128],"T"],lp:[860,128]},
  {f:"f_trial",t:"o_lead",bu:"shop",path:["B",[420,245],[310,245],[310,1200],"L"]},
  {f:"a_guide",t:"f_guide",path:["R","L"]},
  {f:"a_show",t:"f_show",path:["R","L"]},
  {f:"a_known",t:"f_known",path:["R","L"]},
  {f:"f_guide",t:"s_quiz",label:"line unknown",path:["B","T"],lp:[420,421]},
  ...fromEach(["l_kit","l_clin","l_fleet"],t=>({f:"f_guide",t,bu:t.slice(2),path:["R",560,"L"]})),
  {f:"f_guide",t:"o_lead",bu:"shop",path:["B",[420,418],[310,418],[310,1200],"L"]},
  {f:"f_show",t:"s_show",label:"fits · trade show",path:["R","L"],lp:[690,565]},
  {f:"f_show",t:"s_open",label:"fits · open house",path:["R",[560,565],[560,628],"L"],lp:[690,628]},
  {f:"f_show",t:"o_lead",bu:"shop",label:"too small · online store",path:["B",[420,650],[310,650],[310,1200],"L"],lp:[310,925]},
  {f:"f_known",t:"w_sleep",label:"fits",path:["R",[540,790],[540,800],"L"],lp:[520,770]},
  {f:"f_known",t:"k_sleep",bu:"shop",label:"too small",path:["B",[420,890],[340,890],[340,1385],"L"],lp:[460,1385]},
  ...fromEach([["l_kit","s_kit"],["l_clin","s_clin"],["l_fleet","s_fleet"]],([f,t])=>({f,t,bu:f.slice(2),path:["R","L"]})),
  {f:"l_fleet",t:"s_winter",bu:"fleet",path:["R",825,"L"]},
  ...fromEach(["s_kit","s_clin","s_fleet","s_winter","s_show","s_open"],(f,i)=>({f,t:"r_ready",label:i?"":"reaches 75",quiet:true,bu:JBOX.find(b=>b.id===f).bu,path:["R",1125,"L"]})),
  {f:"r_ready",t:"q_talk",label:"rep calls",quiet:true,path:["R","L"]},
  {f:"q_talk",t:"q_proof",dash:"2 5",path:["T","B"]},
  {f:"q_talk",t:"i_order",label:"signs",quiet:true,path:["R","L"]},
  {f:"q_talk",t:"q_park",label:"not now",path:[[1490,367],[1490,425],[1450,425],"T"],lp:[1420,425]},
  {f:"q_talk",t:"q_small",label:"too small",quiet:true,path:[[1570,367],[1570,425],[1642,425],"T"]},
  {f:"q_talk",t:"q_lost",label:"says no",quiet:true,path:[[1600,367],[1600,400],[1840,400],"T"]},
  {f:"i_order",t:"i_nudge",dash:"2 5",path:["T","B"]},
  {f:"i_order",t:"u_use",path:["R","L"]},
  {f:"u_use",t:"u_alert",dash:"2 5",path:["T","B"]},
  {f:"u_use",t:"u_tips",dash:"2 5",path:["B","T"]},
  {f:"u_use",t:"n_renew",path:["R","L"]},
  {f:"n_renew",t:"n_letter",dash:"2 5",path:["T","B"]},
  {f:"n_renew",t:"n_refer",dash:"2 5",path:["B","T"]},
  ...fromEach(["w_news","w_trig","w_why"],t=>({f:"w_sleep",t,path:["R",850,"L"]})),
  ...fromEach(["w_news","w_trig","w_why"],(f,i)=>({f,t:"r_ready",label:i?"":"reaches 75",quiet:true,path:["R",[1320,JBOX.find(b=>b.id===f).y],[1320,367]]})),
  {f:"q_park",t:"w_why",label:"why parked",path:["B",[1450,668],[1125,668],[1125,912],[970,912],"B"],lp:[1450,580]},
  {f:"q_lost",t:"w_why",label:"why they said no",path:["B",[1840,668],[1125,668],[1125,912],[970,912],"B"],lp:[1840,580]},
  {f:"q_small",t:"o_lead",bu:"shop",label:"moves to the store",quiet:true,path:["B",[1642,1142],[700,1142],"T"]},
  {f:"p_join",t:"f_cert",bu:"inst",path:["R","L"]},
  {f:"f_cert",t:"p_active",bu:"inst",label:"certified",path:["R",[540,1040],[540,998],[1150,998],[1150,1040],"L"],lp:[860,998]},
  {f:"f_cert",t:"p_train",bu:"inst",label:"",path:["R",540,"L"]},
  {f:"p_train",t:"p_active",bu:"inst",label:"passes the test",path:["R",[1150,1082],[1150,1040],"L"],lp:[960,1082]},
  {f:"p_active",t:"r_ready",bu:"inst",label:"brings a job",path:[[1230,1013],[1230,367]],lp:[1230,960]},
  {f:"p_active",t:"p_bulletin",bu:"inst",dash:"2 5",path:["R","L"]},
  {f:"p_active",t:"p_lapsed",bu:"inst",label:"no jobs",path:["B",[1270,1100],[1800,1100],"B"],lp:[1530,1100]},
  {f:"p_lapsed",t:"p_check",bu:"inst",dash:"2 5",path:["R","L"]},
  {f:"o_lead",t:"o_series",bu:"shop",path:["R","L"]},
  {f:"o_series",t:"o_buyer",bu:"shop",path:["R","L"]},
  {f:"o_lead",t:"o_buyer",bu:"shop",label:"buys straight away",path:["B",[700,1254],[1530,1254],"B"],lp:[1000,1254]},
  ...fromEach(["k_news","k_trig","k_why"],t=>({f:"k_sleep",t,bu:"shop",path:["R",850,"L"]})),
  ...fromEach(["k_news","k_trig","k_why"],(f,i)=>({f,t:"o_buyer",bu:"shop",label:i?"":"buys a kit",path:["R",[1180,JBOX.find(b=>b.id===f).y],[1180,1254],[1530,1254],"B"],lp:[1360,1254]})),
  {f:"o_buyer",t:"o_setup",bu:"shop",path:["R",1652,"L"]},
  {f:"o_buyer",t:"o_pair",bu:"shop",dash:"6 4",path:["R",1652,"L"]},
  {f:"o_setup",t:"o_live",bu:"shop",path:["R",1940,"L"]},
  {f:"o_pair",t:"o_live",bu:"shop",dash:"6 4",path:["R",1940,"L"]},
  {f:"o_setup",t:"o_stall",bu:"shop",label:"stops",quiet:true,path:["R",1940,"L"]},
  {f:"o_stall",t:"o_rescue",bu:"shop",dash:"2 5",path:["B","T"]},
  {f:"o_live",t:"o_more",bu:"shop",path:["R","L"]},
  {f:"o_live",t:"o_fade",bu:"shop",label:"goes silent",quiet:true,path:["R",2178,"L"]},
  {f:"o_fade",t:"o_back",bu:"shop",dash:"2 5",path:["B","T"]},
];

/* Plays per box. st: "Existing" and "In progress" plays are listed on the map but not offered as new ideas. */
const PLAYS = {
  s_show:[{l:"Same-day note from the stand",s:"sent before the show closes"},{l:"Photo of their layout sketch",s:"for visitors who drew their kitchen"},{l:"Missed-you email",s:"registered for the show, didn't visit the stand"}],
  s_open:[{l:"Open-house thank you",s:"photos, slides and a visit link"},{l:"No-show rebooking",s:"next date at the nearest depot"}],
  q_proof:[{l:"A site like yours",s:"same type, similar number of fridges"},{l:"What one warm night costs",s:"their stock value, our alert time"},{l:"Answers for the person who signs",s:"one page to forward"}],
  i_nudge:[{l:"Where to put the gateway",s:"no reading by day 3"},{l:"First reading received",s:"what the numbers mean"},{l:"One sensor missing",s:"all but one reporting"}],
  u_alert:[{l:"Sensor went silent",s:"24 hours without a reading",st:"Existing"},{l:"Reports going unread",s:"six weeks without an open"},{l:"Same fridge, third alert",s:"suggest a service visit"}],
  u_tips:[{l:"Weekly temperature report",s:"sent every Monday",st:"Existing"},{l:"Door seal check",s:"when a fridge runs warm at night"},{l:"Inspection-ready folder",s:"print the last 90 days"}],
  n_letter:[{l:"Your year in readings",s:"40 days before the plan ends"},{l:"Battery swap included",s:"sensors under 20 percent"},{l:"Second-site price",s:"customers with more than one address"}],
  n_refer:[{l:"A free month for each site",s:"both sides get one"},{l:"Installer hand-off card",s:"left behind after a job"},{l:"Ask after a saved fridge",s:"three days after an alert is fixed"}],
  w_news:[{l:"Open-house invitations",s:"50 points if they come · by postcode",st:"Existing"},{l:"New guide announcement",s:"12 points per download",st:"Existing"},{l:"Monthly newsletter",s:"everyone who opted in",st:"Existing"},{l:"Product launch",s:"by product line"},{l:"Summer heat warning",s:"sent when the forecast passes 30°"}],
  w_trig:[{l:"Pricing page visit",s:"30 points · next morning",st:"Existing"},{l:"Calculator left half done",s:"saves their answers"},{l:"Trial form not finished",s:"no fit check yet"},{l:"Back after four quiet months",s:"what's new since then"},{l:"New branch opened",s:"from a site signal"}],
  w_why:[{l:"Parked: price",s:"smaller layout, monthly plan",st:"Existing"},{l:"Parked: bad timing",s:"asks when to call back"},{l:"Parked: needs approval",s:"one page for the budget holder"},{l:"Turned down: chose someone else",s:"check in at their first renewal"},{l:"Turned down: no reply",s:"three short emails, then stop"}],
  p_bulletin:[{l:"Jobs near you",s:"open requests by postcode"},{l:"New part, old problem",s:"one fix per month",st:"Existing"}],
  o_rescue:[{l:"Gateway never powered on",s:"plug and light check"},{l:"Paired but no readings",s:"move it closer"},{l:"Box still sealed",s:"no app sign-in after a week"}],
  o_more:[{l:"Add a freezer sensor",s:"fridge-only kits after 30 days",st:"Existing"},{l:"Grown past a kit",s:"three or more sensors · offer a rep visit"},{l:"Spare battery pack",s:"month ten"}],
  o_back:[{l:"Sensor silent for a day",s:"live in Customer.io",st:"Existing"},{l:"Still silent after three days",s:"live in Customer.io",st:"Existing"},{l:"Wi-Fi password changed",s:"every sensor silent at once"},{l:"App removed",s:"offer text alerts",st:"In progress"}],
  k_news:[{l:"Two-kit bundle",s:"bakers and corner shops"},{l:"End-of-season price",s:"last year's model"},{l:"Gift for a new business",s:"opening month offer"}],
  k_trig:[{l:"Basket left behind",s:"four hours later"},{l:"Back in stock",s:"asked to be told"},{l:"Compared kits twice",s:"which one suits how many fridges"}],
  k_why:[{l:"Your rep suggested this",s:"handed back as too small"},{l:"Still using a dial thermometer?",s:"read the series, didn't buy"},{l:"Last email from us",s:"asks to stay or go"}],
};

/* fit criteria shown when a diamond is clicked. only: limits a group to the listed diamonds, hide: removes it from them */
const FIT_DEFS = [
  {title:"Kitchens",lead:"Any one of these is enough:",hide:["f_cert"],items:["Three or more fridges or cold rooms","Two or more addresses","Food made on site for delivery"]},
  {title:"Clinics",lead:"Any one of these is enough:",hide:["f_cert"],items:["Stores vaccines, samples or blood","Has to keep temperature records by law","More than one treatment room"]},
  {title:"Fleets",lead:"Any one of these is enough:",hide:["f_cert"],items:["Four or more refrigerated vans","Delivers medicine","Runs overnight routes"]},
  {title:"Certified installer",lead:"All of these:",only:["f_cert"],items:["Passed the online test in the last two years","Holds trade insurance","Has fitted one job with a Northwind engineer"]},
];
const FIT_ROUTES = {f_trial:"Trial requests. Fits → Ready. Too small → starter-kit lead.",f_guide:"Guide downloads. Fits → the series for their product line. Line unknown → the quiz. Too small → starter-kit lead.",f_show:"Show and open-house leads. Fits → the matching follow-up. Too small → starter-kit lead.",f_known:"Existing contacts. Fits → wake-up engine. Too small → kit wake-up engine.",f_cert:"Installer sign-ups. Certified → active installer. Not yet → training series."};

/* ---------------- weekly snapshots ----------------
   In the shared version a weekly job writes these two documents. Here they are built from a short table. */
const STATUS_COUNT = {fresh:"New",curious:"Curious",ready:"Ready",talks:"In talks",install:"Order placed",using:"Customer",parked:"Parked"};
const BOX_SEGMENT = {o_buyer:"Kit orders, last 60 days",o_live:"Kits reporting",o_stall:"Kits never connected",o_fade:"Kits silent now",p_active:"Installers with a job this quarter"};
const SAMPLE_AUDIENCE = { asOf:"2026-02-02",
  crm_status:{New:COUNTS.fresh,Curious:COUNTS.curious,Ready:COUNTS.ready,"In talks":COUNTS.talks,"Order placed":COUNTS.install,Customer:COUNTS.customer,Parked:COUNTS.parked,"Closed out: person":COUNTS.closedPerson,"Closed out: company":COUNTS.closedCompany},
  segments:{"Kit orders, last 60 days":734,"Kits reporting":5120,"Kits never connected":188,"Kits silent now":93,"Installers with a job this quarter":146},
  box_counts:{p_lapsed:{count:58,src:"Installer list",unit:"people"}} };

const BENCHMARKS = {open:.27,click:.031,ctor:.115,unsub:.004,bounce:.018};
const WINDOWS = {"7d":"26 Jan to 1 Feb 2026","30d":"3 Jan to 1 Feb 2026","90d":"4 Nov 2025 to 1 Feb 2026","180d":"6 Aug 2025 to 1 Feb 2026"};
/* share of the 180-day sends that fall in each window, and a small drift in the rates */
const PACE = {steady:{"7d":.04,"30d":.17,"90d":.5,"180d":1},early:{"7d":0,"30d":0,"90d":.3,"180d":1},recent:{"7d":.15,"30d":.6,"90d":1,"180d":1}};
const DRIFT = {"7d":1.09,"30d":.95,"90d":1.04,"180d":1};

/* email row: [name, subject, sent in 180 days, open, click, unsubscribe, hard bounce, soft bounce, pace] */
const PERF_TABLE = [
  {key:"kitchen",name:"Kitchen series",box:"s_kit",audience:"Kitchens that downloaded a guide",src:"HubSpot",emails:[
    ["NW KIT: Kitchen Guide - EM1 Day 0","Your cold-room checklist",3140,.462,.071,.002,.003,.004,"steady"],["NW KIT: Kitchen Guide - EM2 Day 5","The fridge nobody checks on Sundays",2875,.351,.038,.003,.002,.004,"steady"],
    ["NW KIT: Kitchen Guide - EM3 Day 12","How many sensors does a kitchen need?",2610,.318,.052,.002,.001,.003,"steady"],["NW KIT: Kitchen Guide - EM4 Day 20","Want someone to come and look?",2388,.294,.033,.004,.001,.003,"steady"]]},
  {key:"clinic",name:"Clinic series",box:"s_clin",audience:"Clinics, labs and pharmacies that downloaded a guide",src:"HubSpot",emails:[
    ["NW CLIN: Clinic Guide - EM1 Day 0","Your vaccine fridge guide",982,.538,.094,.001,.002,.003,"steady"],["NW CLIN: Clinic Guide - EM2 Day 4","Records an inspector will accept",941,.447,.061,.001,.001,.002,"steady"],["NW CLIN: Clinic Guide - EM3 Day 11","See a clinic set-up in ten minutes",903,.391,.049,.002,.001,.002,"steady"]]},
  {key:"fleet",name:"Fleet series",box:"s_fleet",audience:"Van fleets that downloaded a guide",src:"HubSpot",emails:[
    ["NW FLEET: Fleet Guide - EM1 Day 0","The guide you asked for",706,.187,.012,.006,.009,.011,"steady"],["NW FLEET: Fleet Guide - EM2 Day 6","Cold vans, longer routes",655,.142,.006,.011,.007,.012,"steady"],["NW FLEET: Fleet Guide - EM3 Day 13","Temperature monitoring solutions for fleets",590,.119,.004,.014,.006,.010,"steady"]]},
  {key:"quiz",name:"Which-line quiz",box:"s_quiz",audience:"New contacts with no site type",src:"HubSpot",emails:[
    ["NW: Line Quiz - EM1 Day 1","What do you keep cold?",4470,.334,.081,.003,.004,.006,"steady"],["NW: Line Quiz - EM2 Day 8","One question, three answers",3021,.276,.044,.004,.002,.004,"steady"]]},
  {key:"show",name:"Show follow-ups",box:"s_show",audience:"Badge scans and demos",src:"HubSpot",group:true,emails:[
    ["NW: Show Follow-up - EM1 - Had a demo (Harbor Food Fair)","Your layout from the stand",212,.604,.142,0,.005,.005,"early"],["NW: Show Follow-up - EM1 - Had a demo (Lab Supplies Week)","Your layout from the stand",147,.571,.129,0,.007,0,"recent"],
    ["NW: Show Follow-up - EM1 - Badge scan (Harbor Food Fair)","Good to meet you at the fair",918,.309,.026,.005,.013,.009,"early"],["NW: Show Follow-up - EM1 - Badge scan (Lab Supplies Week)","Good to meet you this week",534,.342,.035,.004,.011,.007,"recent"],["NW: Show Follow-up - EM2 - Badge scan (Harbor Food Fair)","Come and see one running",866,.241,.019,.006,.002,.006,"early"]]},
  {key:"news",name:"Newsletter and open houses",box:"w_news",audience:"Everyone who opted in",src:"HubSpot",group:true,emails:[
    ["NW: Newsletter October","Five fridges, one bad seal",15920,.263,.021,.003,.003,.006,"early"],["NW: Newsletter December","Closing for the holidays? Read this first",16045,.301,.028,.002,.003,.005,"recent"],["NW: Newsletter January","What the heatwave taught us",16310,.284,.024,.003,.002,.005,"recent"],["NW: Open House (Eastbrook depot)","Coffee, cold rooms and a tour",2204,.372,.067,.002,.002,.003,"recent"]]},
  {key:"triggers",name:"Pricing page follow-up",box:"w_trig",audience:"Visited pricing, no request",src:"HubSpot",single:true,emails:[["NW: Pricing Visit Follow-up","Questions about the price?",1377,.418,.088,.003,.002,.003,"steady"]]},
  {key:"parked",name:"Parked check-in",box:"w_why",audience:"Parked on price",src:"HubSpot",emails:[["NW: Parked Price - EM1 Day 46","A smaller layout",104,.337,.029,0,0,.01,"steady"],["NW: Parked Price - EM2 Day 60","Pay by the month instead",88,.284,.023,.011,0,.011,"steady"]]},
  {key:"starter",name:"Starter-kit series",box:"o_series",audience:"New contacts at small sites",src:"HubSpot",emails:[
    ["NW SHOP: Starter Kit - EM1 Day 0","Two sensors are enough",5210,.391,.063,.003,.004,.005,"steady"],["NW SHOP: Starter Kit - EM2 Day 4","Set up before the kettle boils",4688,.322,.041,.004,.002,.004,"steady"],["NW SHOP: Starter Kit - EM3 Day 10","Still writing it on the clipboard?",4190,.297,.039,.005,.001,.004,"steady"]]},
  {key:"setup",name:"Kit set-up series",box:"o_setup",audience:"New kit buyers",src:"Customer.io",emails:[
    ["NW SHOP: Kit Setup - EM1 Day 0","Your kit is on its way",2216,.688,.204,.001,.001,.002,"steady"],["NW SHOP: Kit Setup - EM2 Day 3","Plug this one in first",2190,.612,.187,.001,0,.002,"steady"],["NW SHOP: Kit Setup - EM3 Day 6","Your first reading",1974,.557,.122,.001,0,.002,"steady"],["NW SHOP: Kit Setup - EM4 Day 14","Set an alert you'll notice",1890,.463,.091,.002,0,.002,"steady"]]},
  {key:"second",name:"Second-sensor offers",box:"o_more",audience:"Kit owners after 30 days",src:"Customer.io",single:true,emails:[["NW SHOP: Freezer Add-on","One more for the freezer",1732,.336,.027,.003,.001,.002,"steady"]]},
  {key:"reconnect",name:"Reconnect emails",box:"o_back",audience:"Kits that went silent",src:"Customer.io",emails:[["NW SHOP: Sensor Silent - EM1 Day 1","Your fridge sensor has stopped talking",619,.724,.311,.001,0,.002,"steady"],["NW SHOP: Sensor Silent - EM2 Day 3","Still nothing from your sensor",247,.668,.279,.002,0,.004,"steady"]]},
  {key:"training",name:"Installer training series",box:"p_train",audience:"Installers who signed up",src:"HubSpot",emails:[["NW INST: Installer Training - EM1 Day 0","Welcome, here's the toolkit",338,.627,.231,0,.003,.003,"steady"],["NW INST: Installer Training - EM3 Day 9","Three mistakes we see on site",301,.525,.146,.003,0,.003,"steady"],["NW INST: Installer Training - EM5 Day 21","Ready for the test?",274,.496,.188,.004,0,.004,"steady"]]},
  {key:"bulletin",name:"Installer bulletin",box:"p_bulletin",audience:"Certified installers",src:"HubSpot",group:true,emails:[["NW INST: Bulletin January","New bracket, fewer drill holes",411,.482,.112,.002,.002,.002,"recent"]]},
];
function perfTotals(rows){
  const s=rows.reduce((a,r)=>{ ["del","op","cl","un","hb","sb"].forEach(k=>a[k]+=r[k]); return a; },{del:0,op:0,cl:0,un:0,hb:0,sb:0}), d=s.del||1;
  return {delivered:s.del,open:s.op/d,click:s.cl/d,ctor:s.op?s.cl/s.op:0,unsub:s.un/d,bounce:(s.hb+s.sb)/((s.del+s.hb+s.sb)||1)};
}
/* when a program is flagged: a share of the benchmark for open, click and click-to-open, a multiple of it for the other two */
const FLAG = {minSends:220,open:.7,click:.6,ctor:.65,unsub:1.6,bounce:1.2};
function perfIssues(t){
  if(t.delivered<FLAG.minSends) return ["low volume"];
  const B=BENCHMARKS, out=[];
  if(t.open<B.open*FLAG.open) out.push("open"); if(t.click<B.click*FLAG.click) out.push("click"); if(t.unsub>B.unsub*FLAG.unsub) out.push("unsub"); if(t.bounce>B.bounce*FLAG.bounce) out.push("bounce");
  return out;
}
function buildPerf(){
  const programs=PERF_TABLE.map(({emails,...p})=>{
    const rows=emails.map(([name,subject,sent,o,c,u,h,s,pace])=>{
      const w={}; Object.keys(WINDOWS).forEach(k=>{ const del=Math.round(sent*PACE[pace][k]), r=x=>Math.round(del*x), dr=DRIFT[k]; w[k]={del,op:r(o*dr),cl:r(c*dr),un:r(u),hb:r(h),sb:r(s)}; });
      return {name,subject,...w["180d"],w}; });
    const windows={}; Object.keys(WINDOWS).forEach(k=>{ const totals=perfTotals(rows.map(r=>r.w[k])); windows[k]={totals,issues:perfIssues(totals)}; });
    return {...p,emails:rows,windows,totals:windows["180d"].totals,issues:windows["90d"].issues}; });
  return {asOf:"2 Feb 2026",window:WINDOWS["180d"],windowRanges:WINDOWS,benchmarks:BENCHMARKS,programs};
}

/* ---------------- brief template ---------------- */
const BRIEF_ROWS = [
  ["problem","Problem","What is going wrong, and how do we know?"],["audience","Audience","Who gets this, and who doesn't?"],["audience_filters","Audience filters","The exact rules to rebuild the list"],
  ["message","Message","What should they remember?"],["action","Action","What do we want them to do next?"],["goals","Goals","What does the business get from it?"],["metrics","Metrics","Which numbers say it worked?"],
  ["measurement","Measurement","Where do we read those numbers?"],["launch","Launch","When does it start, and for how long?"],["budget","Budget","What does it cost?"],["references","References","Links and files that help"]
];
const ROLES = [["responsible","Responsible"],["accountable","Accountable"],["consulted","Consulted"],["informed","Informed"]];

/* ---------------- context for Claude prompts (only used when Claude is connected) ---------------- */
const BRAND_VOICE = `NORTHWIND VOICE. Apply it to every subject line, body and button:
- Sound like the engineer at the depot counter: calm, practical, happy to explain.
- Start with the reader's fridge, van or paperwork, then say what we do about it.
- Two short paragraphs at most. One thing to do per email.
- Use numbers only if they are in the brief. If one is missing, write [number needed].
- Subject lines under 45 characters. No capitals for effect and no countdowns.`;
const AUDIENCE_FIELDS = `AUDIENCE FIELDS (use these names in audience_filters):
HubSpot: nw_status, nw_site_type, nw_fridge_count, nw_score, nw_parked_reason, nw_last_scored_on, nw_postcode_area, lists, forms, pages viewed.
Customer.io: kit_model, sensor_count, first_reading_at, last_reading_at, plan_ends_on, battery_percent, app_paired; events sensor_silent, reading_received, plan_renewed.
Use HubSpot for people who haven't bought and Customer.io for customers. If a field is missing, write "NEW: suggested_name" and say what it holds in "why".`;
const LIFECYCLE_FACTS = [
  "Northwind sells temperature sensors for kitchens, clinics and delivery fleets. Reps handle sites that fit; small sites buy starter kits online; installers fit sensors for their own customers.",
  "Statuses in order: New, Curious, Ready, In talks, Order placed, Customer. Side exits: Parked, Closed out, Small site.",
  `${APP.passLabel} makes a contact Ready. ${TIERS.map((t) => `${t.items}: ${t.pts}`).join("; ")}.`,
  "Points only build at sites that fit. A parked contact earns nothing for 45 days.",
  "A series is a fixed set of emails after one action. A trigger is one email sent by one action. A scheduled send goes to a list on a date.",
  "POINTS RULE: before a contact is Ready, the main link in every email must lead to something that earns points. Name the action and its points. Customers, installers and store buyers are exempt.",
  "Never email Closed out contacts. Never send two programs to one person on the same day.",
];
/* points as listed on the Scoring tab, so the two can't disagree */
const pointsFor = (action) => BEHAVIORS.find(([name]) => name === action)[2];
const POINT_ACTIONS = `Book a site visit (${pointsFor("Site visit booked")}) · open house (${pointsFor("Open house attended")}) · sizing calculator or pricing page (${pointsFor("Pricing page")}) · guide download (${pointsFor("Guide download")})`;

/* ---------------- Asana and Drive (only used when those connectors are available) ----------------
   Placeholder ids. Replace them with the ids from your own workspace. */
const ASANA = {
  board:"1000000000001001", // cards pushed here follow the board's columns
  projects:[["1000000000001001","Email ideas"],["1000000000002001","Email requests"],["1000000000003001","Store email"]],
  phaseSection:{brief:"1000000000001101",copy:"1000000000001102",review:"1000000000001103",build:"1000000000001104",live:"1000000000001105"},
  stageField:"1000000000001200", stageOption:{brief:"1000000000001201",copy:"1000000000001202",review:"1000000000001203",build:"1000000000001204",live:"1000000000001205"},
  progressField:"1000000000002200", progressOption:{"not started":"1000000000002201","in progress":"1000000000002202",waiting:"1000000000002203",deferred:"1000000000002204",done:"1000000000002205"},
  progressProjects:["1000000000002001"], // projects that have the progress field
};

/* ---------------- first-run content for the local store ---------------- */
const day = (m,d) => Date.UTC(2026,m-1,d,15);
const SAMPLE_PEOPLE = {"local-user":{name:"You"},"sample-marketing":{name:"Marketing (sample)"},"sample-support":{name:"Support (sample)"},"sample-sales":{name:"Sales (sample)"}};
const brief = (o) => ({brief:{budget:"$0, email only",references:[],...o.b},roles:{responsible:"Email marketing",accountable:"Head of marketing",consulted:o.consulted||"Support",informed:"Sales"},destinations:o.d||[]});
const SPEC_PLACEMENT = {program_name:"Gateway placement help",email_type:"behavioral",...brief({consulted:"Field service",b:{
  problem:["What happens: sensors arrive, but one never sends a reading","Likely cause: the gateway sits behind a steel door"],audience:["Who: customers with a silent sensor on day 3","Leaves: as soon as every sensor reports"],
  audience_filters:[{match:"include",system:"Customer.io",property:"first_reading_at",operator:"is unknown",value:"",why:"no reading yet"},{match:"include",system:"Customer.io",property:"kit_model",operator:"is known",value:"",why:"has a kit"},{match:"exclude",system:"Customer.io",property:"app_paired",operator:"is",value:"false",why:"needs pairing help first"}],
  message:["Move the gateway, not the fridge","Most fixes take five minutes"],action:["Open the placement guide"],goals:["Fewer set-up calls to support"],metrics:["70 percent of silent sensors reporting within a week"],measurement:["Customer.io: share with a first reading after email 1"],launch:["Launch: 2026-03-02","Runs: always on"]},
  d:[{type:"landing page",name:"Placement guide",purpose:"Shows where to put the gateway",must_include:["Floor plan with good and bad spots","A photo of the status light"],owner:"Web"}]})};
const COPY_PLACEMENT = {emails:[{step:1,send_timing:"Day 3 after delivery, 9 am",subject_a:"One sensor is still quiet",subject_b:"Try moving the gateway",preview_text:"It usually takes five minutes.",body_copy:"Hi {first name},\n\nOne of your sensors hasn't sent a reading yet. Steel doors block the signal, so the gateway may be too far away or on the wrong side of one.\n\nThe guide shows the three spots that work in most kitchens.\n\nNorthwind support",cta_text:"See where to put it",cta_link:"Placement guide",scored_action:"product action"}],destination_copy:[{destination:"Placement guide",headline:"Where the gateway goes",subhead:"Three spots that work",body:"Keep it in the same room as the fridge.\n\nStay an arm's length from anything steel.",cta:"I've moved it"}],notes_for_reviewers:["Is an arm's length far enough for the older gateway?"]};
const SPEC_REFRESH = {program_name:"Refresh an old quote",email_type:"nurture",...brief({consulted:"Sales",b:{
  problem:["What happens: a turned-down quote is never opened again","Why now: prices changed in January"],audience:["Who: quotes turned down six or more months ago","Not: anyone a rep has called in the last 60 days"],
  audience_filters:[{match:"include",system:"HubSpot",property:"nw_status",operator:"is",value:"Parked",why:"quote ended"},{match:"include",system:"HubSpot",property:"nw_parked_reason",operator:"is any of",value:"Price, Timing",why:"reasons that change"},{match:"exclude",system:"HubSpot",property:"nw_last_scored_on",operator:"in the last 45 days",value:"",why:"still in the pause"}],
  message:["The old quote can be updated in a day"],action:["Ask for a new quote: 75 points"],goals:["Reopen jobs that were already sized"],metrics:["30 refreshed quotes in the first quarter"],measurement:["CRM: quotes marked as refreshed"],launch:["Launch: 2026-03-16","Runs: two emails over ten days"]}})};
const SPEC_PAIRING = {program_name:"App pairing series",email_type:"nurture",...brief({b:{
  problem:["What happens: the kit works, but nobody gets the alerts because the app isn't paired"],audience:["Who: kit buyers with a reading and no paired app"],audience_filters:[{match:"include",system:"Customer.io",property:"app_paired",operator:"is",value:"false",why:"not paired yet"}],
  message:["Alerts only reach a paired phone"],action:["Pair the app"],goals:["Fewer missed alerts"],metrics:["Eight in ten kits paired by day 10"],measurement:["Customer.io: app_paired by kit"],launch:["Launch: 2026-01-19"]}})};
const RECOS_FLEET = brief({consulted:"Sales",b:{
  problem:["Data: opens and clicks are both well below the benchmark","Cause: emails talk about solutions, not vans"],audience:["Who: fleets with four or more vans"],audience_filters:[{match:"include",system:"HubSpot",property:"nw_site_type",operator:"is",value:"Fleet",why:"right product line"}],
  message:["Know about a warm van before the customer does"],action:["Open the sizing calculator: 30 points"],goals:["More fleet site visits"],metrics:["Open rate at 27 percent"],measurement:["HubSpot: series report by email"],launch:["Launch: 2026-02-23"]}});
const checklist = (n) => ["Build the audience in Customer.io: 1 filter from the brief","Build email 1 in Customer.io (subjects, preview, body, link)","Set up the campaign: trigger, timing and exclusions","Add tracking to every link","Send tests to reviewers and check them on a phone","Get final sign-off","Launch (2026-02-16)"].map((t,i)=>({t,done:i<n}));
const SPEC_TIPS = {program_name:"Door seal check",email_type:"nurture",...brief({b:{problem:["What happens: a worn seal looks like a broken fridge"],audience:["Who: customers with a fridge that runs warm at night"],audience_filters:[{match:"include",system:"Customer.io",property:"sensor_count",operator:"greater than",value:"0",why:"has a sensor"}],message:["Try the paper test before you call an engineer"],action:["Run the paper test"],goals:["Fewer call-outs that weren't needed"],metrics:["Half of readers run the test"],measurement:["Customer.io: link clicks"],launch:["Launch: 2026-02-16"]}})};
const COPY_TIPS = {emails:[{step:1,send_timing:"Morning after a warm night",subject_a:"Is it the door seal?",subject_b:"Try this with a sheet of paper",preview_text:"A test that takes a minute.",body_copy:"Hi {first name},\n\nYour fridge ran warm overnight. Before you call an engineer, shut a sheet of paper in the door and pull. If it slides out, the seal is worn.\n\nNorthwind support",cta_text:"See the test",cta_link:"Door seal page",scored_action:"product action"}],destination_copy:[],notes_for_reviewers:[]};

const SAMPLE_STORE = {
  ideas:[
    {id:"idea-1",title:"Text the kitchen manager when a sensor goes silent",notes:"Email is too slow at 5 am. Start with customers who have more than ten sensors.",stage:"quiet",kind:"idea",status:"exploring",author:"sample-support",created:day(1,21),votes:["sample-support","sample-sales"]},
    {id:"idea-2",title:"Who owns a contact once the pause ends?",notes:"The rep's name stays on the record, so nobody else calls.",stage:"parked",kind:"question",status:"new",author:"sample-sales",created:day(1,28),votes:["sample-marketing"]},
    {id:"idea-3",title:"Loan sensors for schools",notes:"",stage:"fresh",kind:"idea",status:"parked",author:"sample-marketing",created:day(1,9),votes:[]},
  ],
  plays:[],
  queue:[
    {id:"job-1",kind:"optimize",title:"Optimize: Fleet series",step:"l_fleet",program:"fleet",spec:null,recos:RECOS_FLEET,notes:"",status:"queued",author:"sample-marketing",created:day(1,29)},
    {id:"job-2",kind:"new",title:"Refresh an old quote",step:"q_lost",play:null,box:null,spec:SPEC_REFRESH,recos:null,notes:"",status:"in progress",phase:"copy",briefReviewed:true,asanaSkipped:true,author:"sample-sales",created:day(1,26),log:[{what:"Brief approved",at:day(1,27),by:"sample-sales"}]},
    {id:"job-3",kind:"new",title:"Gateway placement help",step:"i_order",play:"Where to put the gateway",box:"i_nudge",spec:SPEC_PLACEMENT,recos:null,notes:"",status:"in progress",phase:"review",copy:COPY_PLACEMENT,copyVersion:1,briefReviewed:true,asanaSkipped:true,author:"sample-support",created:day(1,20),log:[{what:"Brief approved",at:day(1,21),by:"sample-support"},{what:"Copy v1 sent for review",at:day(1,23),by:"sample-support"}]},
    {id:"job-4",kind:"new",title:"Door seal check",step:"u_use",play:"Door seal check",box:"u_tips",spec:SPEC_TIPS,recos:null,notes:"",status:"in progress",phase:"build",copy:COPY_TIPS,copyVersion:2,checklist:checklist(3),briefReviewed:true,asanaSkipped:true,author:"sample-support",created:day(1,12),log:[{what:"Copy v2 approved",at:day(1,30),by:"sample-support"}]},
    {id:"job-5",kind:"new",title:"App pairing series",step:"o_buyer",play:"App pairing series",box:"o_pair",spec:SPEC_PAIRING,recos:null,notes:"",status:"done",phase:"live",completed:day(1,19),author:"sample-marketing",created:day(1,5),log:[{what:"Marked live",at:day(1,19),by:"sample-marketing"}]},
    {id:"job-6",kind:"new",title:"Your year in readings",step:"n_renew",play:"Your year in readings",box:"n_letter",spec:null,recos:null,status:"saved",author:"sample-support",created:day(1,30),
      intake:{qTitle:"Your year in readings",qStep:"n_renew",qType:"nurture",qAud:"Customers whose plan ends in 40 days",qTrig:"plan_ends_on is 40 days away",qGoal:"Renew the plan",qMsg:"Their own numbers: alerts, hours in range",qCad:"2 emails: 40 and 15 days before",qDelay:"",qExcl:"Anyone who asked to cancel",qKpi:"",qWhen:"2026-04-06",qNotes:"",bu:["Kitchens","Clinics"]},notes:"Email type: nurture\nProduct lines: Kitchens, Clinics\nAudience: Customers whose plan ends in 40 days\nTrigger: plan_ends_on is 40 days away\nGoal: Renew the plan"},
  ],
  snapshots:{perf:buildPerf(),audience:SAMPLE_AUDIENCE},
};

if(typeof module!=="undefined") module.exports={APP,LIFECYCLE_FACTS,POINT_ACTIONS,LINES,COUNTS,MAIL,DB_VIEW,MAP_SIZE,COLS,OWNERS,LANES,CORE_Y,XLANES,PATHS,NODES,NODE_MAIL_NOTES,EDGES,TRACKS,PROGRAMS,GAPS,STAGE_COLS,MATRIX,MATRIX_COUNTS,TIERS,BEHAVIORS,SIGNALS,SEGMENTS,SEGMAP,JSIZE,JCOLS,FLOWS,BANDS,JBOX,JLINES,PLAYS,FIT_DEFS,FIT_ROUTES,STATUS_COUNT,BOX_SEGMENT,SAMPLE_AUDIENCE,BENCHMARKS,WINDOWS,FLAG,PERF_TABLE,buildPerf,perfTotals,perfIssues,BRIEF_ROWS,ROLES,ASANA,SAMPLE_PEOPLE,SAMPLE_STORE};
