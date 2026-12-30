/* Nazwy druzyn: rozne zapisy z The Odds API i openfootball sprowadzone do jednej krotkiej nazwy.
   Wpis "Nazwa:slowa/inne slowa": pasuje, gdy wszystkie slowa sa w nazwie. Liczy sie kolejnosc, wczesniejszy wpis wygrywa. */
const RAW={
'eng.1':"Arsenal|Coventry|Hull|Man Utd:manchester united/man utd|Man City:manchester city/man city|Everton|Crystal Palace:palace|Ipswich|Sunderland|Nottm Forest:nottingham/forest|Leeds|Brentford|Spurs:tottenham/spurs|Brighton|Aston Villa:villa|Bournemouth|Newcastle|Liverpool|Fulham|Chelsea",
'eng.2':"Wolves:wolverhampton/wolves|Blackburn|Bolton|Preston|Bristol City:bristol|Millwall|Charlton|Derby|Middlesbrough|Lincoln|Norwich|West Brom:bromwich/west brom|Portsmouth|QPR:queens park/qpr|Stoke|Swansea|Sheffield Utd:sheffield united/sheffield utd|Birmingham|Watford|Southampton|Burnley|West Ham:west ham|Cardiff|Wrexham",
'esp.1':"Alavés:alaves|Getafe|Sevilla|Rayo|Racing:racing|Villarreal|Espanyol|Levante|Deportivo:coruna/deportivo|Elche|Atlético:atletico|Málaga:malaga|Betis|Real Sociedad:sociedad|Athletic:athletic|Valencia|Celta Vigo:celta|Real Madrid:real madrid|Barcelona|Osasuna",
'ita.1':"Inter:inter/internazionale|Milan:milan|Monza|Udinese|Como|Genoa|Napoli|Parma|Cagliari|Frosinone|Juventus|Venezia|Lecce|Atalanta|Sassuolo|Torino|Bologna|Lazio|Roma|Fiorentina",
'ger.1':"Bayern|Stuttgart|Union Berlin:union|Frankfurt|Köln:koln/cologne/koeln|Hoffenheim|Mainz|Paderborn|RB Leipzig:leipzig|Gladbach:monchengladbach/gladbach/moenchengladbach|Elversberg|Leverkusen|Dortmund|Hamburg:hamburger/hamburg|Freiburg|Bremen|Augsburg|Schalke",
'fra.1':"PSG:paris germain/psg|Paris FC:paris|Marseille|Strasbourg|Lens|Auxerre|Le Mans:mans|Brest:brest/brestois|Nice|Lorient|Toulouse|Lyon:lyon/lyonnais|Troyes|Angers|Lille|Le Havre:havre|Monaco|Rennes:rennes/rennais",
'ned.1':"Cambuur|Excelsior|NEC|Telstar|Go Ahead Eagles:ahead|Willem II:willem|PSV|Fortuna Sittard:sittard|AZ Alkmaar:az/alkmaar|ADO Den Haag:haag/ado|Sparta|Feyenoord|Groningen|Utrecht|Zwolle|Ajax|Heerenveen|Twente",
'por.1':"Braga|Estoril|Famalicão:famalicao|Marítimo:maritimo|Casa Pia:casa pia|Vitória:vitoria/guimaraes|Arouca|Estrela|Sporting|Porto|Alverca|Benfica|Académico:academico/viseu|Gil Vicente:gil|Rio Ave:rio ave|Moreirense|Santa Clara:santa clara|Nacional",
nba:"Lakers|Clippers|Pistons|Celtics|Knicks|76ers|Spurs|Thunder|Magic|Hawks|Wizards|Bucks|Heat|Timberwolves|Nets|Hornets|Raptors|Bulls|Grizzlies|Jazz|Pelicans|Pacers|Rockets|Mavericks|Warriors|Trail Blazers:blazers|Suns|Kings|Cavaliers|Nuggets",
nfl:"Seahawks|Patriots|Rams|49ers|Bengals|Buccaneers|Lions|Saints|Titans|Jets|Colts|Ravens|Steelers|Falcons|Panthers|Bears|Jaguars|Browns|Texans|Bills|Raiders|Dolphins|Vikings|Packers|Eagles|Commanders|Chargers|Cardinals|Giants|Cowboys|Chiefs|Broncos",
nhl:"Blue Jackets:columbus/blue jackets|Sabres|Devils|Flyers|Rangers|Islanders|Lightning|Predators|Wild|Flames|Kraken|Mammoth:utah/mammoth|Blackhawks|Sharks|Panthers|Canucks|Oilers|Red Wings:detroit/red wings|Hurricanes|Capitals|Jets|Bruins|Stars|Blues|Golden Knights:vegas/golden knights|Ducks|Penguins|Canadiens|Maple Leafs:toronto/maple leafs|Senators|Avalanche|Kings"};
const words=s=>String(s).replace(/ß/g,'ss').replace(/ø/g,'o').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const TAB=Object.fromEntries(Object.entries(RAW).map(([k,s])=>[k,s.split('|').map(x=>{const[n,a]=x.split(':');return[n,(a||n).split('/').map(words)]})]));
const known=(k,name)=>{const w=new Set(words(name));return(TAB[k]||[]).find(([,A])=>A.some(a=>a.every(q=>w.has(q))))?.[0]||null};
/* druzyna spoza listy (np. spadla rok temu) zostaje pod wlasna nazwa, bez dopiskow typu FC */
const clean=s=>s.replace(/^(FC|AFC|SC|SV|AC|AS|US|SS|CF|CD|UD|RC|RCD|CA|1\.)\s+/,'').replace(/\s+(FC|AFC|SC|CF|AC|BC|\d{2,4})$/,'').trim()||s;
module.exports={known,team:(k,name)=>known(k,name)||clean(name),list:k=>TAB[k].map(x=>x[0])};
