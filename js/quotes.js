// Built-in quotes. Authors are only given where the attribution is well established.
import { state } from './store.js';
import { hash } from './util.js';

export const BUILTIN_QUOTES = [
  { text: 'Small steps every day add up to big changes.' },
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', author: 'Will Durant' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { text: 'Every action you take is a vote for the type of person you wish to become.', author: 'James Clear' },
  { text: 'What you do every day matters more than what you do once in a while.', author: 'Gretchen Rubin' },
  { text: 'Start where you are. Use what you have. Do what you can.', author: 'Arthur Ashe' },
  { text: 'Almost everything will work again if you unplug it for a few minutes, including you.', author: 'Anne Lamott' },
  { text: 'Motivation is what gets you started. Habit is what keeps you going.', author: 'Jim Ryun' },
  { text: 'Fall seven times, stand up eight.', author: 'Japanese proverb' },
  { text: 'Little by little, one travels far.', author: 'Spanish proverb' },
  { text: 'The best time to plant a tree was twenty years ago. The second best time is now.', author: 'Proverb' },
  { text: 'You are allowed to be both a masterpiece and a work in progress.', author: 'Sophia Bush' },
  { text: 'Act as if what you do makes a difference. It does.', author: 'William James' },
  { text: 'Rest is not idleness.', author: 'John Lubbock' },
  { text: 'Be gentle with yourself. You are doing the best you can.' },
  { text: 'Progress, not perfection.' },
  { text: 'Slow progress is still progress.' },
  { text: 'Discipline is remembering what you want.' },
  { text: 'Your future is created by what you do today, not tomorrow.' },
  { text: 'One day or day one. You decide.' },
  { text: 'Tiny habits, quietly kept, become the life you love.' },
  { text: 'Done is better than perfect.' },
  { text: 'Consistency beats intensity.' },
  { text: 'You don’t have to see the whole staircase. Just take the first step.' },
  { text: 'Take care of your body. It’s the only place you have to live.' },
  { text: 'A good laugh and a long sleep are the best cures.', author: 'Irish proverb' },
  { text: 'Bloom where you are planted.' },
  { text: 'Make it simple, make it daily, make it yours.' },
  { text: 'Showing up is half the work.' },
  { text: 'It’s okay to take it one hour at a time.' },
  { text: 'Inhale courage, exhale doubt.' },
  { text: 'Celebrate every tiny win.' },
  { text: 'Missing once is an accident. Missing twice is the start of a new habit.', author: 'James Clear' },
  { text: 'Be stubborn about your goals and flexible about your methods.' },
  { text: 'The secret of your future is hidden in your daily routine.' },
  { text: 'Water the flowers you want to grow.' },
  { text: 'Hard days are part of the journey, not the end of it.' },
  { text: 'You’ve survived every bad day so far.' },
  { text: 'A calm mind is a strong mind.' },
  { text: 'Do something today that your future self will thank you for.' },
  { text: 'Good things take time.' },
  { text: 'Focus on the step in front of you, not the whole staircase.' },
  { text: 'Every morning is a fresh start.' },
  { text: 'You are capable of more than you know.' },
  { text: 'Make today so lovely that yesterday gets jealous.' },
  { text: 'Breathe. It’s just a bad day, not a bad life.' },
  { text: 'Your pace is the right pace.' },
  { text: 'Keep going. Everything you need will come to you at the perfect time.' },
  { text: 'Courage doesn’t always roar. Sometimes it’s the quiet voice saying, “I will try again tomorrow.”', author: 'Mary Anne Radmacher' },
  { text: 'Nothing will work unless you do.', author: 'Maya Angelou' },
  { text: 'Well done is better than well said.', author: 'Benjamin Franklin' },
  { text: 'The journey of a thousand miles begins with one step.', author: 'Lao Tzu' },
  { text: 'Sleep is the golden chain that ties health and our bodies together.', author: 'Thomas Dekker' },
  { text: 'Write it on your heart that every day is the best day in the year.', author: 'Ralph Waldo Emerson' },
  { text: 'Simplicity is the ultimate sophistication.' },
  { text: 'Less perfection, more authenticity.' },
  { text: 'Be proud of how far you’ve come, and have faith in how far you can go.' },
  { text: 'A little progress each day adds up to big results.' },
  { text: 'You are the author of your own story. Make today a good chapter.' },
  { text: 'Gentle consistency is a superpower.' },
];

// Every quote available for rotation: built-ins plus your own.
export function allQuotes() {
  const favs = new Set(state.settings.favBuiltins);
  return [
    ...BUILTIN_QUOTES.map((q, i) => ({ ...q, builtin: i, fav: favs.has(i) })),
    ...state.quotes.map((q) => ({ ...q, mine: true })),
  ];
}

// Stable for a given day. Your own quotes and favourites are weighted 3x.
export function quoteOfDay(k, offset = 0) {
  const pool = [];
  for (const q of allQuotes()) {
    const w = q.mine || q.fav ? 3 : 1;
    for (let i = 0; i < w; i++) pool.push(q);
  }
  return pool[(hash(k) + offset * 7919) % pool.length];
}
