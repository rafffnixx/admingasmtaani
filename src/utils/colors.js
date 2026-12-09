// 📁 admin-web/src/utils/colors.js
export const Colors = {
  // Shiny Orange Theme
  primary: '#F97316',      // Bright Orange
  primaryDark: '#EA580C',  // Deep Orange for hover states
  primaryLight: '#FB923C', // Lighter Orange for gradients
  primaryBg: '#FFF7ED',    // Soft warm orange tint for backgrounds

  // Status Colors
  success: '#2E7D32',
  successBg: '#E8F5E9',
  warning: '#ED6C02',
  warningBg: '#FFF3E0',
  error: '#D32F2F',
  errorBg: '#FFEBEE',
  info: '#0288D1',
  infoBg: '#E1F5FE',

  // Neutrals
  white: '#FFFFFF',
  black: '#0F172A',
  gray: {
    50: '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
  },

  // Text
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textLight: '#94A3B8',
  textInverse: '#FFFFFF',

  // Surfaces
  background: '#F8FAFC', // Light slate grey, so the orange doesn't overwhelm the screen
  surface: '#FFFFFF',
  border: '#E2E8F0',
  divider: '#F1F5F9',

  // Shadows
  shadow: {
    sm: '0 1px 2px rgba(15,23,42,0.06), 0 1px 3px rgba(15,23,42,0.10)',
    md: '0 2px 4px rgba(15,23,42,0.06), 0 4px 8px rgba(15,23,42,0.08)',
    lg: '0 4px 8px rgba(15,23,42,0.06), 0 12px 24px rgba(15,23,42,0.10)',
    xl: '0 8px 16px rgba(15,23,42,0.08), 0 24px 48px rgba(15,23,42,0.14)',
  },
};

export default Colors;