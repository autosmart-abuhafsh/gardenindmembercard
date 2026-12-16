import React from 'react';
import {
  Beaker,
  BookOpen,
  Carrot,
  ClipboardList,
  Flame,
  FlaskConical,
  Flower2,
  Folder,
  Info,
  Leaf,
  Link2,
  MessageSquareHeart,
  Package,
  Sprout,
} from 'lucide-react';

export const COVER_PRESETS = [
  { label: 'Katalog Produk & Nursery', path: '/src/assets/images/cover_katalog_produk_real.jpg' },
  { label: 'Jasa Racik Pupuk & Kompos', path: '/src/assets/images/cover_racik_pupuk_real.jpg' },
  { label: 'Bunga Hias', path: '/src/assets/images/cover_bunga_hias_real.jpg' },
  { label: 'Tanaman Porang', path: '/src/assets/images/cover_porang_real.jpg' },
  { label: 'Tanaman Sayuran', path: '/src/assets/images/cover_sayuran_real.jpg' },
  { label: 'Lombok Besar & Cabai', path: '/src/assets/images/cover_lombok_besar_real.jpg' },
  { label: 'Rumah Kaca Gardenind', path: '/src/assets/images/hero_nursery_real.jpg' },
];

export const ICON_OPTIONS = [
  'Package',
  'FlaskConical',
  'Beaker',
  'MessageSquareHeart',
  'Sprout',
  'Flower2',
  'Leaf',
  'Carrot',
  'Flame',
  'ClipboardList',
  'BookOpen',
  'Info',
  'Folder',
  'Link',
];

export const BotanicalIcon: React.FC<{ name?: string; className?: string }> = ({ name = 'Link', className = 'w-5 h-5' }) => {
  switch (name) {
    case 'Package':
      return <Package className={className} aria-hidden="true" />;
    case 'FlaskConical':
      return <FlaskConical className={className} aria-hidden="true" />;
    case 'Beaker':
      return <Beaker className={className} aria-hidden="true" />;
    case 'MessageSquareHeart':
      return <MessageSquareHeart className={className} aria-hidden="true" />;
    case 'Sprout':
      return <Sprout className={className} aria-hidden="true" />;
    case 'Flower2':
      return <Flower2 className={className} aria-hidden="true" />;
    case 'Leaf':
      return <Leaf className={className} aria-hidden="true" />;
    case 'Carrot':
      return <Carrot className={className} aria-hidden="true" />;
    case 'Flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'ClipboardList':
      return <ClipboardList className={className} aria-hidden="true" />;
    case 'BookOpen':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'Info':
      return <Info className={className} aria-hidden="true" />;
    case 'Folder':
      return <Folder className={className} aria-hidden="true" />;
    default:
      return <Link2 className={className} aria-hidden="true" />;
  }
};
