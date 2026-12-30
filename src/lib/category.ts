import { Banknote, Briefcase, Megaphone, Home, Gamepad2, Cigarette, Dumbbell, HeartPulse, Car, CarTaxiFront, Bus, Fuel, ShoppingBag, ShoppingCart, Utensils, Coffee, Gift, Scissors, Wine, CupSoda, Receipt, Phone, Wifi, Plane, Shirt, BookOpen, GraduationCap, Baby, PawPrint, Wrench, HandCoins, PiggyBank, Wallet, Tag, CircleHelp } from 'lucide-react';
import { catName } from './money';
import type { Category } from './types';

export type Cat = Category & { id: string };
export const ICONS: Record<string, typeof Tag> = { banknote: Banknote, briefcase: Briefcase, megaphone: Megaphone, home: Home, game: Gamepad2, cigarette: Cigarette, sport: Dumbbell, health: HeartPulse, car: Car, taxi: CarTaxiFront, bus: Bus, fuel: Fuel, bag: ShoppingBag, cart: ShoppingCart, food: Utensils, coffee: Coffee, gift: Gift, scissors: Scissors, wine: Wine, drink: CupSoda, receipt: Receipt, phone: Phone, wifi: Wifi, plane: Plane, shirt: Shirt, book: BookOpen, study: GraduationCap, baby: Baby, pet: PawPrint, repair: Wrench, debt: HandCoins, save: PiggyBank, wallet: Wallet, tag: Tag, none: CircleHelp };
export const COLORS = ['#2563eb', '#0891b2', '#059669', '#65a30d', '#ca8a04', '#ea580c', '#dc2626', '#db2777', '#9333ea', '#64748b'];
const GUESS: [RegExp, string, number][] = [
  [/санатсыз/, 'none', 9], [/зарплат|жалақы/, 'banknote', 2], [/реклам/, 'megaphone', 7], [/бизнес/, 'briefcase', 0], [/дом|үй/, 'home', 5], [/отдых|развлеч|ойын/, 'game', 8], [/сигарет|темекі/, 'cigarette', 9],
  [/фитнес|спорт/, 'sport', 2], [/здоров|денсаулық|аптек/, 'health', 6], [/такси/, 'taxi', 4], [/бензин|топлив|жанармай/, 'fuel', 5], [/машин|көлік|авто/, 'car', 0], [/транспорт|автобус/, 'bus', 1],
  [/одежд|киім/, 'bag', 7], [/покуп/, 'bag', 7], [/продукт|азық/, 'cart', 3], [/донер|еда|тамақ|кафе|ресторан/, 'food', 5], [/кофе/, 'coffee', 4], [/подар|сыйлық/, 'gift', 7], [/стриж|шаш/, 'scissors', 1],
  [/алк/, 'wine', 6], [/вода|напит|кола|сусын/, 'drink', 1], [/платеж|комисс|төлем/, 'receipt', 9], [/связ|телефон/, 'phone', 0], [/интернет/, 'wifi', 0], [/путеш|саяхат/, 'plane', 1], [/книг|кітап/, 'book', 4], [/учеб|оқу|образов/, 'study', 0], [/долг|қарыз|займ/, 'debt', 4],
];
export const parentOf = (name: string) => catName(name).split(' / ')[0].trim();
export const leafOf = (name: string) => catName(name).split(' / ').slice(1).join(' / ').trim();

// Өзі таңдаған түрі болса сол, болмаса ата-санаттікі, болмаса атауына қарай.
export function lookOf(name: string, cats: Cat[]): { icon: string; color: string } {
  const full = catName(name), own = cats.find((c) => catName(c.name) === full);
  if (own?.icon && own.color) return { icon: own.icon, color: own.color };
  const parent = parentOf(name);
  if (parent !== full) { const p = lookOf(parent, cats); return { icon: own?.icon || p.icon, color: own?.color || p.color }; }
  const g = GUESS.find(([re]) => re.test(full.toLowerCase()));
  const hash = [...full].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return { icon: own?.icon || g?.[1] || 'tag', color: own?.color || COLORS[g ? g[2] : hash % COLORS.length] };
}
