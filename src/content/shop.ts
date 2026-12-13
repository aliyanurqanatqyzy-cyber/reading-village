/** Things the player can buy with coins at the market stall. */

export type ShopCategory = 'outfit' | 'decor' | 'pet' | 'theme';

export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  description: string;
  price: number;
  /** Colour for outfit items; preview colour for the rest. */
  color: string;
}

export const SHOP_CATEGORIES: ReadonlyArray<{ id: ShopCategory; name: string; text: string }> = [
  {
    id: 'outfit',
    name: 'Outfit colours',
    text: 'New colours for your coat, scarf and hat in the wardrobe.',
  },
  {
    id: 'decor',
    name: 'For your cabin',
    text: 'They appear in your cabin as soon as you buy them.',
  },
  { id: 'pet', name: 'For Biscuit', text: 'Your fox can wear one at a time.' },
  { id: 'theme', name: 'Reading themes', text: 'Colours for every panel and book page.' },
];

export const SHOP_ITEMS: readonly ShopItem[] = [
  {
    id: 'outfit-gold',
    category: 'outfit',
    name: 'Gold',
    description: 'A warm, shiny gold.',
    price: 30,
    color: '#E8B931',
  },
  {
    id: 'outfit-mint',
    category: 'outfit',
    name: 'Mint',
    description: 'Fresh as a spring morning.',
    price: 30,
    color: '#7FE3C4',
  },
  {
    id: 'outfit-lavender',
    category: 'outfit',
    name: 'Lavender',
    description: 'Soft and calm.',
    price: 30,
    color: '#C9B6FF',
  },
  {
    id: 'outfit-coral',
    category: 'outfit',
    name: 'Coral',
    description: 'Bright like a summer beach.',
    price: 30,
    color: '#FF9A8A',
  },

  {
    id: 'decor-rainbow-rug',
    category: 'decor',
    name: 'Rainbow rug',
    description: 'Replaces the plain rug.',
    price: 40,
    color: '#FF8FC7',
  },
  {
    id: 'decor-fairy-lights',
    category: 'decor',
    name: 'Fairy lights',
    description: 'Twinkle along the cabin wall.',
    price: 50,
    color: '#FFD23F',
  },
  {
    id: 'decor-monstera',
    category: 'decor',
    name: 'Big plant',
    description: 'A leafy friend by the wardrobe.',
    price: 45,
    color: '#2FA866',
  },
  {
    id: 'decor-globe',
    category: 'decor',
    name: 'Old globe',
    description: 'For dreaming about faraway books.',
    price: 60,
    color: '#36B5F0',
  },
  {
    id: 'decor-fox-bed',
    category: 'decor',
    name: 'Fox bed',
    description: 'Biscuit naps here while you read.',
    price: 35,
    color: '#FF8A3D',
  },

  {
    id: 'pet-bandana',
    category: 'pet',
    name: 'Red bandana',
    description: 'Classic and brave.',
    price: 25,
    color: '#F2453D',
  },
  {
    id: 'pet-bow',
    category: 'pet',
    name: 'Blue bow tie',
    description: 'Very smart.',
    price: 25,
    color: '#3D7BF0',
  },
  {
    id: 'pet-flowers',
    category: 'pet',
    name: 'Flower crown',
    description: 'Blossoms all year.',
    price: 40,
    color: '#FF8FC7',
  },
  {
    id: 'pet-crown',
    category: 'pet',
    name: 'Tiny crown',
    description: 'For a royal reading companion.',
    price: 60,
    color: '#FFC933',
  },

  {
    id: 'theme-paper',
    category: 'theme',
    name: 'Paper',
    description: 'The village default.',
    price: 0,
    color: '#E9EDE4',
  },
  {
    id: 'theme-meadow',
    category: 'theme',
    name: 'Meadow',
    description: 'Green and sunny.',
    price: 60,
    color: '#DDF5CF',
  },
  {
    id: 'theme-rose',
    category: 'theme',
    name: 'Rose',
    description: 'Pink like cherry blossom.',
    price: 60,
    color: '#FFE1EE',
  },
  {
    id: 'theme-night',
    category: 'theme',
    name: 'Night owl',
    description: 'Dark pages for evening reading.',
    price: 80,
    color: '#26304F',
  },
];

export const DEFAULT_THEME = 'theme-paper';
export const shopItem = (id: string) => SHOP_ITEMS.find((i) => i.id === id);
