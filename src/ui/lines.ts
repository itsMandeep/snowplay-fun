import { ride } from '../config/rides';

export const wishGreetings = [
  'May Santa bring you a little magic this New Year.',
  'Five snowmen, one wish. May it come true!',
  'Santa tucked your wish beside his heart.',
  'May the New Year bring you what you wished for.',
  'A little star just lit up for your wish.',
  'Your wish is on the sleigh, in the warm seat.',
  'The snowmen heard you. They’re all rooting for you.',
  'Santa read it twice, and smiled both times.',
  'Wish received. The elves are putting the kettle on.',
  'A reindeer is carrying your wish very carefully.',
  'May this be the year it finds its way to you.',
  'We wrapped your wish in a scarf to keep it warm.',
  'It’s on the nice list now. So are you.',
  'May your New Year be soft, bright and full of cocoa.',
  'The moon promised to keep an eye on your wish.',
] as const;

/** What the panel says while nothing is typed into it, in turn. */
export const lines = [
  'Shh… the snowmen are listening',
  'Psst, my nose is a carrot. Please don’t eat it',
  'Roll me a friend?',
  'Warm hugs only. But not too warm',
  'Two snowballs and a dream…',
  'Somebody lost a mitten in here',
  'Do snowmen have cold feet? Asking for a friend',
  'Tap + and a reindeer may come by',
  'Snow much to do, snow little time',
  'I was a puddle once. Long story',
  'Will you stay until I melt?',
  'I’d wave back, but my arms are twigs',
  'You look like someone who gives good scarves',
  'My summer plans? We don’t talk about summer',
  'I smelled something nice. It was my nose again',
  'No two snowflakes are alike. I checked eleven',
  'I’m not shivering, I’m dancing',
  'Cocoa for you. I’ll just hold the cup. Briefly',
  'The bunny next door keeps staring at my nose',
  'I’ve been standing here all day. Glad you came',
  'I counted the snowflakes. Then I sneezed',
  'It’s quiet out here. The nice kind of quiet',
  'Been on my feet all day. Well, on my snowball',
  'You make it feel less cold in here',
];

/** How to finish a row of balls that lies on the snow. */
export const rowLine = (balls: number) =>
  balls >= ride.busBalls
    ? 'Wave over them, there and back, for a bus'
    : balls >= ride.minBalls
      ? 'Wave there and back for a car, or make 6 for a bus'
      : undefined;
export const fullLine = 'So much snow! Sweep a little for us, please?';
