// Gerado por tools/build-piece-colors.mjs — não editar à mão.
// Cor principal de cada peça do criador, usada para recolorir a arte detalhada do personagem.
import type { Sex } from './character';

export type ClothingCategory = 'top' | 'outer' | 'bottom' | 'shoes';

export const PIECE_COLORS: Record<Sex, Record<ClothingCategory, Record<string, string>>> = {
  'feminina': {
    'top': {
      'camiseta_branca': '#f3e8d9',
      'camiseta_preta': '#6b646e',
      'camiseta_raio': '#6b646e',
      'regata_original': '#dec4b4',
      'regata_preta': '#6b646e'
    },
    'outer': {
      'jaqueta_bege': '#906541',
      'jaqueta_couro': '#373039',
      'moletom_cinza': '#605961',
      'moletom_preto': '#37323b'
    },
    'bottom': {
      'calca_cargo': '#697452',
      'jeans_azul': '#4d708b',
      'jeans_preto': '#55515a',
      'shorts_original': '#c6ad9f'
    },
    'shoes': {
      'coturno': '#786660',
      'tenis_branco': '#fff3e4',
      'tenis_original': '#e7d6c2'
    }
  },
  'masculina': {
    'top': {
      'camiseta_branca': '#f3e8d9',
      'camiseta_preta': '#6b646e',
      'camiseta_raio': '#6b646e',
      'regata_original': '#dec4b4',
      'regata_preta': '#6b646e'
    },
    'outer': {
      'jaqueta_bege': '#bb8e5c',
      'jaqueta_couro': '#504650',
      'moletom_cinza': '#847e87',
      'moletom_preto': '#514b55'
    },
    'bottom': {
      'calca_cargo': '#697452',
      'jeans_azul': '#4d708b',
      'jeans_preto': '#55515a',
      'shorts_original': '#c6ad9f'
    },
    'shoes': {
      'coturno': '#786660',
      'tenis_branco': '#e5dcd2',
      'tenis_original': '#83756b'
    }
  }
};
