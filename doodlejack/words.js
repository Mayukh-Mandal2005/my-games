// The words: [easy, medium, hard] for each category. Easy ones are single things most people can
// draw, medium ones take a moment, hard ones need an idea. The category is shown to nobody but
// the faker, whose only clue it is.
var DJ = globalThis.DJ || (globalThis.DJ = {});
DJ.words = Object.entries({
  'Animals': [
    'ant,bat,bear,bee,bird,butterfly,cat,cow,crab,dog,duck,elephant,fish,frog,giraffe,horse,lion,monkey,mouse,owl,panda,pig,rabbit,shark,sheep,snail,snake,spider,whale,crocodile,octopus,penguin',
    'camel,dolphin,flamingo,hedgehog,kangaroo,lobster,mosquito,parrot,peacock,raccoon,rhinoceros,scorpion,squirrel,swan,tiger,tortoise,zebra,seahorse,jellyfish,ostrich,hippo,sloth,cobra,goat,turkey,donkey,starfish,caterpillar,woodpecker,dinosaur,wolf,fox',
    'chameleon,porcupine,platypus,walrus,vulture,praying mantis,anteater,guard dog,cat burglar,early bird,spider web,wild goose chase,herd of sheep,hibernation,migration,dragonfly,centipede,black sheep,guinea pig,bird watching'],
  'Food and drink': [
    'apple,banana,bread,cake,carrot,cookie,doughnut,egg,grapes,burger,hot dog,ice cream,lollipop,mushroom,pear,pineapple,pizza,strawberry,watermelon,birthday cake,cheese,corn,lemon,cherry',
    'asparagus,blueberry,broccoli,sandwich,onion,peanut,peas,potato,steak,coffee cup,popsicle,samosa,sushi,popcorn,noodles,pancakes,mango,taco,coconut,chilli,milkshake,garlic,toast,cup of tea,pretzel,jam jar,honey,avocado,pumpkin,fried egg,chocolate bar,kebab,wine glass,dumplings,soup',
    'banana split,corn on the cob,brain freeze,food fight,leftovers,secret recipe,street food,breakfast in bed,midnight snack,all you can eat,burnt toast,too spicy,barbecue,candlelit dinner,fortune cookie,cooking show,sour milk,vending machine,takeaway,hangover'],
  'Around the house': [
    'bed,book,broom,bucket,candle,chair,clock,cup,door,house,key,ladder,light bulb,scissors,spoon,table,teapot,toothbrush,umbrella,pillow,sofa,hammer,fork,window,stairs,toilet',
    'alarm clock,bathtub,ceiling fan,chandelier,fireplace,floor lamp,frying pan,lantern,microwave,picture frame,rake,screwdriver,sink,spade,toaster,vase,washing machine,house plant,envelope,paper clip,toothpaste,mirror,fridge,doormat,curtains,remote control,plunger,coat hanger,iron,vacuum cleaner,sponge,wardrobe,doorbell,axe,saw,drill,dustbin,pencil sharpener,hairdryer,blanket,mousetrap,safety pin',
    'spring cleaning,leaking tap,power cut,moving house,spare room,secret door,messy bedroom,noisy neighbours,home alone,lost keys,garage sale,hide the evidence,dirty laundry,squeaky door,room service,do not disturb,odd socks,junk drawer,cold shower,blocked toilet'],
  'Places': [
    'beach,bridge,castle,church,farm,tent,mountain,windmill,lighthouse,hospital,barn,pyramid,igloo,cave,school,park',
    'desert island,airport,cinema,volcano,library,treehouse,waterfall,prison,zoo,railway station,skyscraper,temple,petrol station,swimming pool,circus tent,haunted house,harbour,football stadium,garden,waterslide,playground,museum,supermarket,jungle,village,Eiffel Tower,Taj Mahal,police station,car park,aquarium',
    'traffic jam,underground,crossroads,middle of nowhere,lost city,waiting room,emergency exit,dead end,border control,construction site,ghost town,maze,graveyard,rooftop party,secret island,North Pole,Bermuda Triangle,Great Wall of China,parallel universe,one way street,black hole'],
  'People and jobs': [
    'baby,king,queen,pirate,clown,chef,cowboy,angel,doctor,farmer,police officer,painter,ninja',
    'astronaut,dentist,magician,firefighter,ballerina,robber,postman,referee,barber,lifeguard,judge,waiter,scuba diver,detective,bride,photographer,plumber,beekeeper,mime,window cleaner,teacher,soldier,pilot,drummer,knight,caveman,butcher,tailor,fisherman,twins,bodyguard,mechanic',
    'babysitter,taxi driver,double agent,tour guide,night watchman,fortune teller,stuntman,hitchhiker,bank robber,backseat driver,boss,influencer,archaeologist,ventriloquist,stand-up comedian,news reader,landlord,lost tourist,celebrity,bad loser,know-it-all,teacher’s pet,third wheel,surgeon,politician'],
  'Things that move': [
    'airplane,bicycle,bus,car,train,truck,rocket,helicopter,skateboard,submarine,sailing boat,hot air balloon,tractor,van',
    'ambulance,bulldozer,canoe,cruise ship,fire engine,motorbike,parachute,police car,flying saucer,roller skates,speedboat,auto rickshaw,wheelchair,cable car,shopping trolley,double decker bus,scooter,digger,sledge,race car,paper plane,unicycle,ferry,tricycle,monster truck,escalator,tank,rowing boat,camper van,lift,pogo stick',
    'flat tyre,broken down car,seat belt,emergency landing,parallel parking,speeding ticket,shipwreck,jet lag,road trip,conveyor belt,test drive,running late,rush hour,car wash,catapult,runaway train,space station,learner driver,low fuel,wrong way'],
  'Nature and weather': [
    'cactus,cloud,flower,grass,leaf,lightning,moon,rain,rainbow,snowman,star,sun,tree,fire,ocean',
    'campfire,palm tree,river,snowflake,tornado,sunflower,puddle,iceberg,acorn,rainstorm,bird nest,seaweed,coral reef,avalanche,shooting star,bamboo,quicksand,eclipse,anthill,mushroom cloud,rose,wave,whirlpool,desert,sunset,cliff,cobweb,pond,icicle,solar system,feather,seashell',
    'earthquake,global warming,food chain,heatwave,falling leaves,four seasons,gravity,photosynthesis,drought,echo,evolution,tsunami,monsoon,fog,northern lights,full moon,high tide,sunburn,wind chime,silver lining,tree rings,tip of the iceberg'],
  'Sport and play': [
    'football,basketball,kite,dice,balloon,drum,goal,swing,teddy bear,trophy,yo-yo',
    'baseball bat,boomerang,golf,tennis racket,dumbbell,roller coaster,seesaw,snorkel,diving board,bowling,trampoline,chess,cricket bat,boxing,dartboard,hopscotch,surfing,archery,table tennis,skipping rope,jigsaw puzzle,juggling,karate,sandcastle,weightlifting,playing cards,skiing,water pistol,pillow fight,snowball fight,merry-go-round,slingshot,medal,marathon,ice skating,yoga',
    'tug of war,hide and seek,arm wrestling,penalty shootout,photo finish,own goal,musical chairs,limbo,pole vault,synchronised swimming,relay race,treasure hunt,rock paper scissors,sore loser,extra time,bungee jump,triathlon,stone skimming,home advantage,balancing act,sumo wrestling,personal best,blindfold,staring contest'],
  'Doing something': [
    'sleeping,crying,swimming,running,eating,reading,dancing,jumping,laughing,kissing',
    'sneezing,snoring,fishing,tickling,sunbathing,walking the dog,brushing teeth,climbing a wall,opening a present,milking a cow,chewing gum,taking a selfie,singing,knitting,digging a hole,waving goodbye,blowing a kiss,ironing,skydiving,tying shoelaces,painting a fence,feeding ducks,hugging,whistling,shaving,writing a letter',
    'sleepwalking,daydreaming,whispering,stuck in a lift,slipping on a banana,singing in the shower,missing the bus,moonwalking,falling asleep in class,waking up late,procrastinating,eavesdropping,holding your breath,telling a secret,breaking up,cheating in an exam,getting lost,pulling a prank,forgetting a name,queueing,showing off,sweeping it under the rug,walking on eggshells,spilling the beans,stealing the show,binge watching,multitasking,counting sheep'],
  'Stories and make-believe': [
    'ghost,dragon,mermaid,robot,alien,crown,sword,wizard,unicorn,zombie,skull,witch',
    'vampire,genie,time machine,treasure map,flying carpet,crystal ball,giant,superhero,magic wand,gingerbread man,mummy,yeti,three little pigs,sea monster,magic mirror,magic beans,glass slipper,cyclops,centaur,fairy,phoenix,troll under a bridge,pot of gold,Medusa,message in a bottle,pumpkin carriage',
    'werewolf,invisible man,evil twin,time travel,happy ending,plot twist,once upon a time,curse,love potion,haunted doll,alien abduction,mind reading,secret identity,Trojan horse,Achilles heel,fountain of youth,Pandora’s box,parallel world,body swap,abominable snowman,wishing well,kiss the frog,double rainbow,sleeping beauty,Atlantis'],
  'Music, screens and gadgets': [
    'camera,computer,guitar,headphones,laptop,piano,phone,radio,television,microphone,trumpet,torch',
    'binoculars,calculator,cello,harp,keyboard,megaphone,saxophone,violin,drum kit,tabla,satellite,phone charger,disco ball,telescope,game controller,drone,wifi,traffic light,compass,printer,flute,bagpipes,maracas,USB stick,smartwatch,VR headset,record player,accordion,jukebox,calculator watch,magnet,microscope',
    'video call,low battery,karaoke,password,cracked screen,going viral,air guitar,autocorrect,computer virus,one-hit wonder,group chat,no signal,artificial intelligence,the cloud,cryptocurrency,surround sound,software update,spam email,encore,conductor,stage fright,wrong number,you’re on mute,404 error,deepfake,screen time'],
  'Clothes and body': [
    'hat,shoe,sock,eye,hand,nose,ear,foot,tooth,t-shirt,face,moustache,beard,glasses,trousers',
    'bow tie,bracelet,brain,flip flops,helmet,jacket,lipstick,necklace,purse,shorts,sweater,underwear,watch,backpack,suitcase,belt,elbow,knee,skeleton,mask,scarf,high heels,crutches,ponytail,mohawk,raincoat,wig,tattoo,plaster,dressing gown,apron,muscles,thumb,tongue',
    'goosebumps,bad hair day,wardrobe malfunction,hiccups,growing pains,wisdom tooth,cold feet,butterflies in your stomach,heartbreak,x-ray,fingerprint,blushing,itchy sweater,pins and needles,sweaty palms,funny bone,false teeth,bed head,black eye,stiff neck'],
  'Ideas and moments': [
    'love,birthday,heart,money,map,music,party,gift',
    'wedding,New Year,Christmas,Diwali,Halloween,surprise party,nightmare,treasure,passport,newspaper,flag,fireworks,photo album,first kiss,homework,graduation,ticket,sale,recycling,diamond,lottery,queue,calendar,hourglass,bomb,balance',
    'jealousy,déjà vu,blind date,bankruptcy,karma,awkward silence,beginner’s luck,Monday morning,peer pressure,guilty pleasure,writer’s block,white lie,elephant in the room,piece of cake,raining cats and dogs,time flies,long distance relationship,bad idea,last minute,second chance,revenge,freedom,infinity,midlife crisis,nostalgia,win-win,lost in translation,needle in a haystack,cherry on top,house of cards'],
}).flatMap(([cat, levels]) => levels.flatMap((list, i) => list.split(',').map(word => ({ word, cat, lv: i + 1 }))));

// Desi words, for rooms that turn them on. They are mixed in with the others.
DJ.desi = Object.entries({
  'Desi food': [
    'chai,samosa,roti,laddu,jalebi,papad,mango lassi,ice gola',
    'pani puri,vada pav,masala dosa,idli,biryani,paneer tikka,gulab jamun,kulfi,butter chicken,pav bhaji,paan,tiffin box,sugarcane juice,coconut water,pickle jar,momos',
    'extra mirchi,free dhaniya,cutting chai,fighting over the last samosa,wedding buffet,maa ke haath ka khana'],
  'Desi life': [
    'cricket,sari,turban,bangles,diya,rangoli,kite fight,ludo,carrom,pressure cooker',
    'auto rickshaw,mehendi,dhol,hand pump,charpai,kurta,lungi,bindi,steel glass,mosquito racket,gully cricket,ceiling fan on five,chappal,agarbatti,rakhi,garland,scooter with four people',
    'load shedding,joint family,arranged marriage,flying chappal,nosy aunty,sharma ji ka beta,board exams,plastic on the sofa,biscuit tin full of thread,missed call,jugaad,last bench'],
  'Desi places and days': [
    'Taj Mahal,Holi,Diwali,monsoon,temple,mela',
    'Red Fort,India Gate,local train,Himalayas,houseboat,railway platform,chai stall,Ganesh Chaturthi,Navratri,Durga Puja,Eid,snake charmer,cow on the road,camel ride,tea garden,toll booth',
    'baraat,Mumbai rain,Delhi winter,Bengaluru traffic,IRCTC website,sleeping on the top berth,speed breaker,sale on Diwali,chain pulling,horn OK please'],
  'Bollywood and cricket': [
    'bat and ball,film star,umpire,microphone stand,sunglasses',
    'item song,villain,hero entry,sixer,wicket,helicopter shot,film poster,stadium wave,slow motion run,item dance,World Cup',
    'dancing in the rain,running around trees,Mogambo,long lost brother,twin brothers separated at birth,super over,duck out,third umpire,interval popcorn'],
}).flatMap(([cat, levels]) => levels.flatMap((list, i) => list.split(',').map(word => ({ word, cat, lv: i + 1, desi: true })))).filter(w => !DJ.words.some(o => o.word === w.word));
if (typeof module !== 'undefined') module.exports = DJ;
