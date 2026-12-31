export interface Topic {
  name: string;
  aka: string;
  icon: string;
  strong: string;
  weak: string;
}

// `aka` is what else people may call a group on the whole topic. `strong` words nearly always mean the topic. `weak`
// ones only count beside others. `_` stands for a space, and `*` for any ending. The words after the English ones are
// Spanish, Portuguese, French, German, Italian, Turkish, Russian, Arabic, Hindi, Japanese, Korean and Chinese.
export const topics: Topic[] = [
  {
    name: "Gaming",
    aka: "games gamers videogames juegos videojuegos jogos jeux spiele giochi oyun игры ゲーム 게임 游戏",
    icon: "gaming",
    strong:
      "grand_theft_auto free_fire csgo pubg standoff_2 standoff2 splatoon crusader_kings europa_universalis fighting_game* rocket_league gaming games gameplay* videogame* video_game* minecraft fortnite roblox nintendo playstation ps4 ps5 xbox zelda pokemon super_mario mario_kart skyrim gta esports speedrun* let's_play* playthrough* walkthrough* valorant overwatch terraria elden_ring genshin call_of_duty league_of_legends counter-strike dota warzone videojuego* juegos jogos jeux_video videospiel* oyun* игры игр стандофф* ألعاب गेमिंग ゲーム 実況 マインクラフト 게임 游戏 遊戲",
    weak: "game steam twitch rpg dlc boss mods modded fifa lore streamer* juego jogo jeu spiel zocken gamer*",
  },
  {
    name: "Music",
    aka: "musica musique musik muzik музыка 音楽 음악 音乐",
    icon: "music",
    strong:
      "music musician* song songs album albums official_video official_audio official_mv lyric lyrics lyrical guitar* bassist drummer drums piano hip_hop lofi dj_set orchestra symphony concert* rapper vevo musica cancion* musique chanson* musik lieder sarki* muzik музыка песни موسيقى اغاني गाने संगीत 音楽 歌ってみた 음악 노래 音乐 歌曲",
    weak: "cover covers tribute_band* feat audio visualiser records band bands bass beats remix live singer singing sing jazz rock metal rap techno house playlist visualizer mv dj track tracks tour melody chords ost video_oficial clip_officiel",
  },
  {
    name: "Films",
    aka: "film movies cinema cine peliculas filme filmes kino фильмы 映画 영화 电影",
    icon: "films",
    strong:
      "movie movies film films cinema* filmmak* hollywood screenplay* official_trailer teaser_trailer vfx box_office pelicula* cine filme filmes kino sinema фильм* кино أفلام फिल्म 映画 영화 电影 電影",
    weak: "trailer* teaser marvel star_wars director* scene scenes netflix oscar* sequel visual_effects review tv shows actors",
  },
  {
    name: "Podcasts",
    aka: "podcast",
    icon: "podcasts",
    strong: "podcast* podcasts ポッドキャスト 팟캐스트 播客 подкаст* بودكاست पॉडकास्ट",
    weak: "episode* guest guests conversations interviews entrevista*",
  },
  {
    name: "AI",
    aka: "artificial_intelligence ia ki",
    icon: "ai",
    strong:
      "inteligencia_artificial ai artificial_intelligence machine_learning deep_learning chatgpt openai llm llms gpt gpt-4 gpt-5 neural_network* generative_ai midjourney intelligence_artificielle kunstliche_intelligenz 人工知能 인공지능 人工智能",
    weak: "claude gemini prompt* agents robots automation",
  },
  {
    name: "Tech",
    aka: "technology tecnologia technologie technik teknoloji технологии テック 科技",
    icon: "tech",
    strong:
      "tech technology smartphone* gadget* iphone* android laptop* macbook* unboxing gpu cpu rtx nvidia intel amd headphones pc_build* computers tecnologia technologie technik teknoloji технологи* гаджет* смартфон* تقنية تكنولوجيا टेक ガジェット スマホ 스마트폰 테크 手机 科技",
    weak: "phone phones pc apple samsung galaxy google windows hardware pixel ipad camera_test specs battery benchmark* computer device* chip handy",
  },
  {
    name: "Coding",
    aka: "programming developers dev programacion programacao programmation programmieren プログラミング",
    icon: "coding",
    strong:
      "wordpress coding coder codesmith* learn_to_code learning_to_code programming programmer* javascript typescript python software_engineer* web_dev* web_development software_development developer* devops linux react node.js css sql rust_programming golang algorithm* data_science programacion programacao programmation programmieren yazilim программировани* برمجة プログラミング 프로그래밍 编程 編程",
    weak: "code software developers web api database framework* rust java docker full_stack github computer_science hacking tutorial* crash_course",
  },
  {
    name: "Science",
    aka: "ciencia ciencias sciences wissenschaft scienza bilim наука 科学 과학",
    icon: "science",
    strong:
      "science* scientist* scientific physics chemistry biology neuroscience laboratory ciencia* ciencias sciences wissenschaft* scienza bilim наука науки علوم विज्ञान 科学 과학 科學",
    weak: "experiment* engineering engineer research quantum chemical* atom* evolution bacteria molecule* gravity nuclear lab universe magnet* reaction slow_motion physik chemie explained",
  },
  {
    name: "Learning",
    aka: "education educational educacion educacao bildung образование 教育",
    icon: "learning",
    strong:
      "education educational academy courses lectures university lessons_for homework exam_prep educacion educacao aprender bildung nachhilfe egitim образование تعليم शिक्षा 勉強 교육 教育",
    weak: "quiz quizzes trivia learn learning lesson* course school student* study teacher* teach explained tutoring sat grammar biology economics introduction_to crash_course",
  },
  {
    name: "News",
    aka: "politics noticias actualites actu nachrichten notizie haberler новости ニュース 뉴스 新闻",
    icon: "news",
    strong:
      "news breaking_news journalism headlines politics political noticias noticiero noticiario actualites actu actus nachrichten tagesschau notizie haber haberler новости الأخبار أخبار न्यूज़ समाचार खबर ニュース 뉴스 新闻 新聞",
    weak: "election* senate president government parliament prime_minister war supreme_court trump biden congress democracy report* analysis world elecciones eleicoes bundestag wahl politica politik guerra infos",
  },
  {
    name: "Sport",
    aka: "sports deportes esportes spor спорт スポーツ 스포츠 体育",
    icon: "sport",
    strong:
      "disc_golf track_and_field trackandfield sport sports football soccer basketball nba nfl mlb nhl ufc mma boxing tennis golf cricket baseball rugby hockey premier_league champions_league wrestling wwe volleyball badminton athletics olympic* futbol futebol fussball bundesliga calcio спорт футбол رياضة كرة_القدم क्रिकेट スポーツ 陸上 サッカー 野球 스포츠 축구 야구 体育 足球",
    weak: "highlights goal goals match matches league playoffs finals quarterback coach team teams fc real_madrid barcelona liverpool arsenal fight fights knockout gol goles partido trick_shot* tactics super_bowl",
  },
  {
    name: "Motorsport",
    aka: "motorsports racing",
    icon: "motorsport",
    strong: "racing_team bathurst motorsport* formula_1 f1 formula_one nascar motogp indycar wrc le_mans grand_prix karting sim_racing racing_driver формула_1",
    weak: "racing race lap laps circuit qualifying ferrari red_bull drift paddock pole_position rally",
  },
  {
    name: "Fitness",
    aka: "workout workouts gym exercise",
    icon: "fitness",
    strong:
      "fitness workout* gym bodybuild* yoga pilates calisthenics crossfit strength_training weightlifting powerlifting personal_trainer marathon running_shoes hiit exercise* musculacion musculacao musculation ganzkorper antrenman тренировк* फिटनेस 筋トレ ヨガ 헬스 운동 健身 瑜伽",
    weak: "muscle* abs lifting lifter* training running runner* run fat_loss lose_fat lose_weight protein stretch* cardio bodyweight squat* nutrition six_pack entrenamiento treino",
  },
  {
    name: "Cooking",
    aka: "food foods recipes cocina comida cozinha cuisine kochen cucina yemek кулинария 料理 요리 美食",
    icon: "cooking",
    strong:
      "baking_recipes cooking recipe recipes chef kitchen baking food foods foodie street_food cuisine bread pizza pasta sourdough bbq grill* dessert* cake cakes coffee espresso cocina recetas receta receitas culinaria cozinha recette recettes rezept* kochen backen ricetta ricette cucina yemek tarif* рецепт* готовим кулинар* وصفات طبخ रेसिपी खाना レシピ 料理 キッチン 요리 레시피 美食 食谱 食譜",
    weak: "eat eating delicious restaurant* steak chicken meal* dinner taste tasting flavor vegan burger sauce cheese chocolate cookie* spicy fried noodles rice curry tea cocktail* beer wine comida cook",
  },
  {
    name: "Travel",
    aka: "travelling traveling viajes viagens voyage voyages reisen viaggi seyahat путешествия 旅行 여행",
    icon: "travel",
    strong:
      "travel travels traveling travelling traveler* traveller* backpacker* van_life vanlife tourist* tourism itinerary viaje viajes viajar viajando viagem viagens voyage voyages reisen reise viaggi viaggio seyahat gezi путешеств* سفر यात्रा 旅行 旅 여행 旅游 旅遊",
    weak: "country countries city hotel* hostel flight flights island trip abroad visiting visit world tour guide_to japan italy paris thailand europe asia beach airport",
  },
  {
    name: "Aviation",
    aka: "planes aeroplanes airplanes aircraft",
    icon: "travel",
    strong: "aviation airplane* aeroplane* aircraft cockpit airliner* boeing airbus flight_simulator aviacion aviacao aviatik luftfahrt авиаци* طيران 航空 비행기",
    weak: "pilot pilots plane planes airline* airport* flight flights flying landing runway 747 737 a380",
  },
  {
    name: "Cars",
    aka: "car motoring automotive coches carros autos voitures auto arabalar авто 車 자동차 汽车",
    icon: "cars",
    strong:
      "car cars automotive supercar* motorcycle* motorbike* bmw porsche ferrari lamborghini mustang audi corvette drag_race test_drive car_review* mechanic coches carros autos voiture voitures fahrbericht* gebrauchtwagen elektroauto* araba* otomobil авто автомобил* машин* سيارات कार 車 バイク 자동차 汽车 汽車",
    weak: "auto engine turbo tesla toyota honda ford harley v8 garage drive driving drives motoring motor moto vw race truck trucks junkyard mercedes",
  },
  {
    name: "Trains",
    aka: "railways",
    icon: "trains",
    strong: "train_spotting trains railway* railroad* locomotive* model_railway trenes ferrocarril* eisenbahn* поезда 鉄道 電車 기차 火车",
    weak: "train rail tube station stations subway metro steam tram trams",
  },
  {
    name: "Money",
    aka: "finance finances investing finanzas financas finanzen финансы 投資",
    icon: "money",
    strong:
      "economics make_money side_hustle* investing investor* finance finances financial stock_market stocks real_estate crypto* bitcoin ethereum altcoin* budgeting etf etfs dividend* passive_income personal_finance wealth inversion* finanzas financas investir investimento* finanzen aktien geldanlage borsa инвестици* финанс* استثمار निवेश 投資 株 재테크 주식 理财 股票",
    weak: "money market markets debt invest budget millionaire* economy economics trading trader* mortgage retire* dinero dinheiro geld rich",
  },
  {
    name: "Business",
    aka: "startups entrepreneurship negocios",
    icon: "business",
    strong: "entrepreneur* startup startups marketing ecommerce e-commerce dropshipping saas business negocios empreendedor* emprendedor* emprendimiento unternehmer* бизнес أعمال बिजनेस ビジネス 창업 创业 創業",
    weak: "ceo founder* sales sell company companies brand branding strategy customers social_media agency",
  },
  {
    name: "Comedy",
    aka: "funny humour humor comedia お笑い 코미디",
    icon: "comedy",
    strong: "comedy comedian* stand-up_comedy standup sketch_comedy comedy_sketch* parody parodies funny_videos humor humour comedia kabarett komedi юмор كوميديا कॉमेडी お笑い 漫才 芸人 コント 코미디 개그 喜剧",
    weak: "funny hilarious sketch sketches jokes joke laugh pranks prank skit skits satire improv",
  },
  {
    name: "Art",
    aka: "drawing arte kunst sanat 絵 그림",
    icon: "art",
    strong: "graffiti street_art mural* art_tutorial* fine_art acrylic_paint* oil_paint* drawing drawings draw painting paintings watercolor* watercolour* sketchbook illustrat* procreate digital_art how_to_draw dibujo dibujar desenho dessin zeichnen malen resim рисова* رسم イラスト 그림 绘画",
    weak: "paint sketch sketching anatomy portrait* canvas pencil* animation animator creative color ink art artist* arte painter",
  },
  {
    name: "Photography",
    aka: "photo photos fotografia photographie fotografie 写真 사진",
    icon: "photography",
    strong: "photography photographer* photos lightroom street_photography fotografia photographie fotografie fotografcilik фотограф* تصوير फोटोग्राफी 写真 사진 摄影 攝影",
    weak: "photo camera cameras lens lenses sony canon nikon fujifilm leica portrait* landscape* editing_tips shoot composition",
  },
  {
    name: "DIY",
    aka: "making woodworking crafts bricolaje bricolage heimwerken",
    icon: "diy",
    strong: "diy woodwork* woodturning carpentry home_improvement workbench welding epoxy handyman 3d_print* bricolaje bricolage heimwerk* holz* tischler* marangoz своими_руками 木工 목공",
    weak: "build building builds built tools tool repair* restor* wood workshop handmade crafts craft renovation how_to_fix how_to_make saw plumbing table making maker makers",
  },
  {
    name: "Home",
    aka: "homes interiors hogar casa maison wohnen ev",
    icon: "home",
    strong: "interior_design home_decor homes tiny_house* tiny_home* small_space* minimalism minimalist house_tour* home_makeover decoracion wohnung* einrichtung интерьер* インテリア 인테리어 家居",
    weak: "home house apartment* decor organizing cleaning declutter* makeover renovation kitchen_makeover design lifestyle room",
  },
  {
    name: "Animals",
    aka: "pets wildlife animales animais animaux tiere hayvanlar животные 動物 동물",
    icon: "animals",
    strong: "animal animals wildlife dog dogs puppy puppies cat cats kitten* pets aquarium reptile* veterinar* horses zoo mascotas perros gatos animaux tiere hunde katzen hayvan* животн* حيوانات जानवर 動物 猫 犬 동물 강아지 고양이 动物",
    weak: "pet rescue* wild nature species snake* shark* bird birds fish turtle* horse vet paws",
  },
  {
    name: "Kids",
    aka: "children ninos criancas enfants kinder cocuk дети キッズ 키즈",
    icon: "kids",
    strong: "lullab* kids nursery_rhyme* for_children toddler* preschool* cartoons_for abc_song infantil infantiles kinderlieder comptines cocuk* для_детей мультик* أطفال बच्चों 子供 キッズ 어린이 키즈 동요 儿童",
    weak: "children toys toy baby rhymes pretend_play colors cartoon* family phonics ninos criancas enfants kinder",
  },
  {
    name: "Space",
    aka: "astronomy espacio espaco weltraum космос 宇宙 우주",
    icon: "space",
    strong: "nasa spacex astronomy astronaut* astrophysics cosmology telescope* spaceflight outer_space black_hole* starship astronomia weltraum uzay космос* فضاء अंतरिक्ष 宇宙 우주 太空",
    weak: "space universe launch mars moon galaxy orbit planet planets satellite* cosmic falcon stars solar_system rover rocket rockets",
  },
  {
    name: "Books",
    aka: "reading booktube libros livros livres bucher kitap книги 本 책",
    icon: "books",
    strong: "books booktube book_review* bookshelf literature novels book_club libros livros livres litterature bucher kitap* книги كتب किताब 読書 책 书评",
    weak: "book reading read author* novel library reader writer writing fiction fantasy",
  },
  {
    name: "History",
    aka: "historia histoire geschichte storia tarih история 歴史 역사 历史",
    icon: "history",
    strong: "history historical historian* medieval ancient_rome ancient_egypt roman_empire world_war ww1 ww2 archaeolog* tarih история تاريخ इतिहास 歴史 역사 历史 歷史",
    weak: "ancient empire* war wars battle* century roman romans civilization* kingdom king historic dynasty napoleon* documentary historia histoire geschichte",
  },
  {
    name: "True crime",
    aka: "crime",
    icon: "true-crime",
    strong: "true_crime murder murders serial_killer* cold_case* unsolved crime_stories criminal_psychology crimenes crimes_reais affaires_criminelles kriminalfalle криминал* 未解決事件 범죄",
    weak: "crime killer killers mystery mysteries missing case vanished detective* disappearance interrogation* criminal evidence disturbing",
  },
  {
    name: "Beauty",
    aka: "makeup skincare belleza beleza 美容 뷰티",
    icon: "beauty",
    strong: "makeup make-up skincare skin_care beauty cosmetics maquillaje maquiagem maquillage schminken makyaj макияж* مكياج मेकअप メイク 메이크업 뷰티 化妆 美妆",
    weak: "hair nails glam lipstick foundation routine sephora acne tutorial hairstyle* belleza beleza",
  },
  {
    name: "Fashion",
    aka: "style moda mode мода ファッション 패션",
    icon: "fashion",
    strong: "fashion streetwear outfit outfits lookbook thrift* clothing menswear moda mode_femme стиль_одежды أزياء फैशन ファッション 패션 时尚",
    weak: "style styling clothes closet wardrobe dress runway vintage sneaker* haul met_gala wear",
  },
  {
    name: "Health",
    aka: "medicine medical salud saude sante gesundheit saglik здоровье 健康 건강",
    icon: "health",
    strong: "meditation* mindfulness medical_doctor real_doctor medical medicine mental_health physician* nurse cardiolog* psychiatr* therapist* health healthy_living salud saude bienestar sante gesundheit saglik здоровь* врач* صحة स्वास्थ्य 健康 건강",
    weak: "hypnosis affirmations disease* anxiety adhd depression therapy hospital sleep heart diet nutrition wellness symptoms brain surgery dr doctor doctors",
  },
  {
    name: "Faith",
    aka: "religion christian church bible fe glaube",
    icon: "faith",
    strong: "christianity christians jesus_christ bible church gospel catholic* islam* quran sermon* theology prayer ministries iglesia biblia igreja eglise kirche kuran церковь православ* القرآن إسلام भक्ति 教会 교회 찬양 教會",
    weak: "god faith pray praying worship pastor spiritual holy genesis scripture religion* allah dios deus christian* jesus",
  },
  {
    name: "Languages",
    aka: "language_learning idiomas linguas langues sprachen языки 語学",
    icon: "languages",
    strong: "learn_english learn_german learn_spanish learn_french learn_japanese learn_korean learn_chinese learn_italian linguistic* polyglot* languages english_lesson* english_grammar aprender_ingles aprenda_ingles ingles английский 英会話 英語 영어회화 英语",
    weak: "language english german spanish french japanese korean grammar vocabulary pronunciation phrases fluent beginners accent dialect",
  },
  {
    name: "Maths",
    aka: "math mathematics matematicas matematica mathe математика 数学 수학",
    icon: "maths",
    strong: "math maths mathematic* calculus algebra geometry matematicas matematica mathe mathematik matematik математик* رياضيات गणित 数学 수학 數學",
    weak: "numbers number theorem equation* prime primes pi proof infinity statistics square",
  },
  {
    name: "Chess",
    aka: "ajedrez xadrez echecs schach шахматы チェス",
    icon: "chess",
    strong: "chess ajedrez xadrez echecs schach satranc шахмат* شطرنج शतरंज チェス 将棋 체스 国际象棋",
    weak: "magnus_carlsen grandmaster* elo checkmate opening gambit kasparov",
  },
  {
    name: "Gardening",
    aka: "garden plants jardin jardineria garten",
    icon: "gardening",
    strong: "garden gardening gardener* houseplant* greenhouse permaculture jardin jardineria jardinage jardim garten* bahce сад огород* حديقة बागवानी 園芸 ガーデニング 정원 园艺",
    weak: "plants plant planting seeds tomato* vegetables soil grow growing compost pruning flowers harvest",
  },
  {
    name: "Outdoors",
    aka: "outdoor camping hiking",
    icon: "camping",
    strong: "camping hiking hike bushcraft backpacking fishing thru-hik* mountaineering climbing survival_skills angler* overlanding pesca senderismo randonnee wandern angeln kamp balik_avi рыбалка поход* تخييم صيد キャンプ 釣り 登山 캠핑 낚시 등산 露营 钓鱼",
    weak: "outdoor outdoors survival tent wilderness trail trails mountains adventure* shelter lake river alaska hunting",
  },
  {
    name: "Cycling",
    aka: "bikes biking ciclismo cyclisme",
    icon: "cycling",
    strong: "cycling cyclist* bicycle* mountain_bik* mtb road_bike* gravel_bike* tour_de_france bikepacking ciclismo cyclisme velo fahrrad* radfahren bisiklet велосипед* 自転車 자전거 自行车",
    weak: "bike bikes biking ride riding trail trails wheels climb saddle peloton",
  },
  {
    name: "Anime",
    aka: "manga アニメ 애니",
    icon: "anime",
    strong: "anime manga animes otaku crunchyroll naruto one_piece dragon_ball jujutsu_kaisen demon_slayer attack_on_titan аниме أنمي एनीमे アニメ 漫画 애니 动漫 動畫",
    weak: "shonen cosplay japan opening season amv",
  },
];
