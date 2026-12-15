// Exercise library, workout templates and training splits.
export const KIND={M:'Machine',A:'Assisted machine',S:'Smith machine',C:'Cable',D:'Dumbbell',B:'Barbell',W:'Bodyweight'};
export const FAM={M:'Machines',A:'Machines',S:'Machines',C:'Machines',D:'Free weights',B:'Free weights',W:'Bodyweight'};
export const GROUPS=['Chest','Shoulders','Back','Legs','Arms','Core'];
export const RAW=[
['chest-press','Chest press','Chest',8,12,'M:m-chest-press:Chest press machine|S:smith-bench:Smith bench press|D:db-bench:Dumbbell bench press|B:bb-bench:Barbell bench press|W:pushup:Push-up'],
['incline-press','Incline press','Chest',8,12,'M:m-incline:Incline chest press machine|S:smith-incline:Smith incline press|D:db-incline:Incline dumbbell press|C:c-incline:Low-to-high cable press'],
['chest-fly','Chest fly','Chest',10,15,'M:m-pec-fly:Pec fly machine|C:c-fly:Cable crossover fly|D:db-fly:Dumbbell fly'],
['shoulder-press','Shoulder press','Shoulders',8,12,'M:m-shoulder-press:Shoulder press machine|S:smith-ohp:Smith overhead press|D:db-ohp:Seated dumbbell press|B:bb-ohp:Barbell overhead press'],
['lateral-raise','Lateral raise','Shoulders',12,15,'M:m-lateral:Lateral raise machine|C:c-lateral:Cable lateral raise|D:db-lateral:Dumbbell lateral raise'],
['rear-delt','Rear delt fly','Shoulders',12,15,'M:m-rear-delt:Reverse pec deck|C:c-face-pull:Cable face pull|D:db-rear-delt:Bent-over dumbbell fly'],
['lat-pulldown','Lat pulldown','Back',8,12,'M:m-pulldown:Lat pulldown machine|C:c-pulldown:Cable lat pulldown|A:a-pullup:Assisted pull-up|W:pullup:Pull-up'],
['row','Row','Back',8,12,'M:m-row:Seated row machine|C:c-row:Seated cable row|S:smith-row:Smith bent-over row|D:db-row:One-arm dumbbell row|B:bb-row:Barbell bent-over row'],
['back-ext','Back extension','Back',10,15,'M:m-back-ext:Back extension machine|W:hyperext:Hyperextension bench|D:db-hyperext:Weighted hyperextension'],
['squat','Squat','Legs',8,12,'S:smith-squat:Smith squat|M:m-hack:Hack squat machine|D:db-goblet:Dumbbell goblet squat|B:bb-squat:Barbell back squat'],
['leg-press','Leg press','Legs',10,15,'M:m-leg-press:Leg press machine|M:m-hleg-press:Seated horizontal leg press'],
['rdl','Romanian deadlift','Legs',8,12,'S:smith-rdl:Smith Romanian deadlift|C:c-pull-through:Cable pull-through|D:db-rdl:Dumbbell Romanian deadlift|B:bb-rdl:Barbell Romanian deadlift'],
['lunge','Lunge / split squat','Legs',8,12,'S:smith-split:Smith split squat|D:db-lunge:Dumbbell walking lunge|D:db-bss:Dumbbell Bulgarian split squat|W:bw-lunge:Bodyweight lunge'],
['leg-ext','Leg extension','Legs',10,15,'M:m-leg-ext:Leg extension machine|C:c-leg-ext:Cable leg extension'],
['leg-curl','Leg curl','Legs',10,15,'M:m-seated-curl:Seated leg curl|M:m-lying-curl:Lying leg curl|D:db-leg-curl:Dumbbell leg curl'],
['glute','Glutes','Legs',10,15,'M:m-glute:Glute kickback machine|C:c-kickback:Cable glute kickback|S:smith-thrust:Smith hip thrust|D:db-thrust:Dumbbell hip thrust'],
['abductor','Hip abduction','Legs',12,20,'M:m-abductor:Hip abductor machine|C:c-abduct:Cable hip abduction'],
['adductor','Hip adduction','Legs',12,20,'M:m-adductor:Hip adductor machine|C:c-adduct:Cable hip adduction'],
['calf','Calf raise','Legs',12,20,'M:m-calf-lp:Calf press on leg press|M:m-seated-calf:Seated calf raise|S:smith-calf:Smith standing calf raise|D:db-calf:Dumbbell calf raise'],
['biceps','Biceps curl','Arms',10,15,'M:m-curl:Biceps curl machine|C:c-curl:Cable curl|D:db-curl:Dumbbell curl|D:db-hammer:Dumbbell hammer curl|B:ez-curl:EZ-bar curl'],
['triceps','Triceps extension','Arms',10,15,'M:m-tri-ext:Triceps extension machine|C:c-pushdown:Cable rope pushdown|D:db-oh-ext:Overhead dumbbell extension|D:db-kickback:Dumbbell kickback'],
['dip','Dip','Arms',8,12,'M:m-dip:Seated dip machine|A:a-dip:Assisted dip|W:bench-dip:Bench dip|W:dip:Parallel bar dip'],
['ab-crunch','Crunch','Core',12,20,'M:m-ab:Ab crunch machine|C:c-crunch:Kneeling cable crunch|W:crunch:Floor crunch'],
['leg-raise','Leg raise','Core',10,15,"W:captain:Captain's chair knee raise|W:hanging-raise:Hanging leg raise|W:lying-raise:Lying leg raise"],
['rotation','Torso rotation','Core',12,15,'M:m-torso:Rotary torso machine|C:c-woodchop:Cable woodchop|D:db-russian:Dumbbell Russian twist']
];
export const TPL=[
['Push',['chest-press','incline-press','shoulder-press','lateral-raise','chest-fly','triceps']],
['Pull',['lat-pulldown','row','rear-delt','back-ext','biceps']],
['Legs',['leg-press','squat','leg-curl','leg-ext','glute','calf']],
['Upper',['chest-press','row','shoulder-press','lat-pulldown','biceps','triceps']],
['Lower',['leg-press','rdl','leg-ext','leg-curl','abductor','calf']],
['Full body',['leg-press','chest-press','lat-pulldown','shoulder-press','leg-curl','ab-crunch']]
];
export const STEP={lb:{M:10,A:10,S:10,C:5,D:5,B:10,W:5},kg:{M:5,A:5,S:5,C:2.5,D:2,B:5,W:2.5}};
/* Training days: each slot lists movements to rotate through. The first two slots are main lifts (change every 4-week block); the rest change weekly. */
export const DAYS={
 fbA:['Full body A',[['leg-press','squat'],['chest-press','incline-press'],['lat-pulldown','row'],['leg-curl','rdl'],['shoulder-press','lateral-raise'],['ab-crunch','leg-raise']]],
 fbB:['Full body B',[['squat','lunge'],['row','lat-pulldown'],['incline-press','chest-press'],['rdl','glute'],['lateral-raise','rear-delt'],['biceps','triceps']]],
 fbC:['Full body C',[['lunge','leg-press'],['shoulder-press','dip'],['lat-pulldown','row'],['leg-ext','leg-curl'],['chest-fly','rear-delt'],['calf','rotation']]],
 upA:['Upper A',[['chest-press','incline-press'],['row','lat-pulldown'],['shoulder-press','dip'],['lateral-raise','chest-fly'],['biceps'],['triceps']]],
 upB:['Upper B',[['lat-pulldown','row'],['incline-press','chest-press'],['chest-fly','dip'],['rear-delt','lateral-raise'],['triceps'],['biceps']]],
 loA:['Lower A',[['squat','leg-press'],['rdl','leg-curl'],['leg-ext','lunge'],['glute','abductor'],['calf'],['ab-crunch','leg-raise']]],
 loB:['Lower B',[['leg-press','squat'],['leg-curl','rdl'],['lunge','leg-ext'],['abductor','adductor'],['calf'],['rotation','ab-crunch']]],
 push:['Push',[['chest-press','incline-press'],['shoulder-press'],['incline-press','chest-fly'],['lateral-raise'],['triceps'],['dip','chest-fly']]],
 pushB:['Push B',[['incline-press','chest-press'],['shoulder-press'],['chest-fly','dip'],['lateral-raise'],['dip','triceps'],['ab-crunch']]],
 pull:['Pull',[['lat-pulldown','row'],['row','lat-pulldown'],['rear-delt'],['back-ext','rdl'],['biceps'],['leg-raise','ab-crunch']]],
 pullB:['Pull B',[['row','lat-pulldown'],['lat-pulldown','row'],['rear-delt'],['rdl','back-ext'],['biceps'],['rotation']]],
 legs:['Legs',[['leg-press','squat'],['squat','lunge'],['leg-curl'],['leg-ext'],['glute','abductor'],['calf']]],
 legsB:['Legs B',[['squat','leg-press'],['rdl'],['lunge','leg-press'],['leg-curl'],['adductor','glute'],['calf']]],
 chest:['Chest & triceps',[['chest-press','incline-press'],['incline-press','chest-press'],['chest-fly'],['dip'],['triceps']]],
 back:['Back & biceps',[['lat-pulldown','row'],['row','lat-pulldown'],['back-ext'],['rear-delt'],['biceps']]],
 shoulders:['Shoulders & core',[['shoulder-press'],['lateral-raise'],['rear-delt'],['ab-crunch','leg-raise'],['rotation']]]
};
export const SPLITS={
 2:[['fb2','Full body',['fbA','fbB'],'Two different full-body days. Every muscle gets trained twice a week, which is the best use of two sessions.']],
 3:[['fb3','Full body',['fbA','fbB','fbC'],'Three different full-body days. Every muscle gets trained three times a week without repeating a day.'],
    ['ppl3','Push / pull / legs',['push','pull','legs'],'Each muscle once a week, with more exercises for it. Longer, more focused days.']],
 4:[['ul4','Upper / lower',['upA','loA','upB','loB'],'Each muscle twice a week. The A and B days use different exercises.'],
    ['pplf4','Push / pull / legs + full body',['push','pull','legs','fbA'],'A push / pull / legs week topped up with a full-body day.']],
 5:[['ulppl5','Upper / lower + push / pull / legs',['upA','loA','push','pull','legs'],'Most muscles twice a week, with a different focus each day.'],
    ['bro5','One body part a day',['chest','back','legs','shoulders','loB'],'Lots of work per muscle, but most muscles get trained only once a week.']],
 6:[['ppl6','Push / pull / legs twice',['push','pull','legs','pushB','pullB','legsB'],'Push / pull / legs run twice, with the B days using different exercises.']]
};
export const EQUIP_DEF=['M','A','S','C','D','W'];
