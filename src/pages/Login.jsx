// 📁 admin-web/src/pages/Login.jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, TextField, Button, Alert, Avatar,
  CircularProgress, InputAdornment, IconButton, Divider, Stack,
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  LocalShipping as TruckIcon,
  Verified as VerifiedIcon,
  Bolt as BoltIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import { adminAuthAPI } from '../services/api';

const ORANGE = '#F97316';
const ORANGE_LIGHT = '#FB923C';
const ORANGE_DARK = '#EA580C';
const ORANGE_DEEP = '#C2410C';
const INK = '#0B1220';
const FIELD_BG = '#F3F4F6';

// Slow, soft ease-out: starts gently, lands without snapping
const SMOOTH = 'cubic-bezier(0.16, 1, 0.3, 1)';

// Motion is disabled for users who asked their device to reduce it
const REDUCED = {
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none !important',
    transition: 'none !important',
    transform: 'none !important',
    opacity: '1 !important',
  },
};

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ phone_number: '', password: '' });
  const [charMissing, setCharMissing] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await adminAuthAPI.login(form);
      const token = response.data?.token ?? response.data?.data?.token;
      const user = response.data?.user ?? response.data?.data?.user;

      if (!token || !user) {
        setError('Invalid response from server. Missing token or user.');
        return;
      }
      if (user.user_type !== 'admin') {
        setError('This account does not have admin access.');
        return;
      }

      localStorage.setItem('admin_token', token);
      localStorage.setItem('admin_user', JSON.stringify(user));
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Login error:', err);
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Login failed. Please check your credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: <TruckIcon />, title: 'Live order tracking' },
    { icon: <BoltIcon />, title: 'Instant inventory sync' },
    { icon: <VerifiedIcon />, title: 'Verified agent network' },
  ];

  const screenshots = [
    { src: '/screenshots/01-home.png', rotate: -6 },
    { src: '/screenshots/03-tracking.png', rotate: 0 },
    { src: '/screenshots/04-orders.png', rotate: 6 },
  ];

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: FIELD_BG,
      borderRadius: 2,
      transition: `box-shadow 0.4s ${SMOOTH}`,
      '& fieldset': { borderColor: 'transparent' },
      '&:hover fieldset': { borderColor: '#D1D5DB' },
      '&.Mui-focused': { boxShadow: `0 0 0 4px ${ORANGE}25` },
      '&.Mui-focused fieldset': { borderColor: ORANGE, borderWidth: 2 },
    },
  };

  return (
    <Box
      sx={{
        height: '100vh',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        '@keyframes floatOrb': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(30px, -20px) scale(1.08)' },
        },
        '@keyframes fadeUp': {
          from: { opacity: 0, transform: 'translateY(20px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        // Form travels from the right edge into the center, slowly
        '@keyframes formFromRight': {
          from: { opacity: 0, transform: 'translateX(60vw)' },
          '30%': { opacity: 1 },
          to: { opacity: 1, transform: 'translateX(0)' },
        },
        '@keyframes shine': {
          '0%': { transform: 'translateX(-120%) skewX(-20deg)' },
          '100%': { transform: 'translateX(220%) skewX(-20deg)' },
        },
        ...REDUCED,
      }}
    >
      {/* FULL SCREEN ORANGE BACKGROUND */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(135deg, ${ORANGE_LIGHT} 0%, ${ORANGE} 40%, ${ORANGE_DARK} 75%, ${ORANGE_DEEP} 100%)`,
          zIndex: 0,
        }}
      >
        <Box
          component="img"
          src="/marketing/feature-graphic.png"
          alt=""
          onError={(e) => { e.target.style.display = 'none'; }}
          sx={{
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            objectFit: 'cover', opacity: 0.12, mixBlendMode: 'luminosity',
          }}
        />
        <Box sx={{
          position: 'absolute', top: -160, right: -140, width: 520, height: 520,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.35) 0%, transparent 70%)',
          animation: 'floatOrb 14s ease-in-out infinite',
          ...REDUCED,
        }} />
        <Box sx={{
          position: 'absolute', bottom: -120, left: -120, width: 420, height: 420,
          borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,237,213,0.5) 0%, transparent 70%)',
          animation: 'floatOrb 18s ease-in-out infinite reverse',
          ...REDUCED,
        }} />
      </Box>

      {/* LEFT SIDE: BRANDING, with the dancing character beside the words */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flex: '1 1 55%',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          zIndex: 1,
          p: { md: 6, lg: 8 },
          color: '#fff',
          height: '100%',
          maxWidth: 800,
          mx: 'auto',
        }}
      >
        {/* Top logo */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, animation: `fadeUp 1s ${SMOOTH} 0.1s both`, ...REDUCED }}>
          <Box
            component="img"
            src="/branding/logo-mark.png"
            alt="Gas Mtaani"
            onError={(e) => { e.target.style.display = 'none'; }}
            sx={{
              width: 58, height: 58, objectFit: 'contain', bgcolor: '#fff',
              borderRadius: 3, p: 0.5, boxShadow: '0 10px 30px rgba(124,45,18,0.35)',
            }}
          />
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 900, letterSpacing: 0.5, lineHeight: 1 }}>
              Gas Mtaani
            </Typography>
            <Typography variant="caption" sx={{ color: '#FFEDD5', fontWeight: 800, letterSpacing: 1.5, fontSize: 11 }}>
              TRUSTED. DELIVERED. MTAANI.
            </Typography>
          </Box>
        </Box>

        {/* Middle: character beside the headline */}
        <Box sx={{ py: 2, display: 'flex', alignItems: 'center', gap: 3 }}>
          <Box
            sx={{
              flex: '0 0 auto',
              width: { md: 160, lg: 200 },
              animation: `fadeUp 1s ${SMOOTH} 0.25s both`,
              ...REDUCED,
            }}
          >
            {charMissing ? (
              <Avatar
                sx={{
                  width: { md: 160, lg: 200 },
                  height: { md: 160, lg: 200 },
                  bgcolor: '#fff',
                  color: ORANGE_DARK,
                  boxShadow: '0 16px 36px rgba(124,45,18,0.35)',
                }}
              >
                <PersonIcon sx={{ fontSize: { md: 90, lg: 110 } }} />
              </Avatar>
            ) : (
              <Box
                component="img"
                src="/marketing/login-character.gif"
                alt=""
                onError={() => setCharMissing(true)}
                sx={{
                  width: '100%',
                  height: 'auto',
                  display: 'block',
                  filter: 'drop-shadow(0 16px 24px rgba(124,45,18,0.35))',
                }}
              />
            )}
          </Box>

          <Box sx={{ flex: 1 }}>
            <Typography
              variant="h3"
              sx={{
                fontWeight: 900, mb: 2, lineHeight: 1.15, letterSpacing: -0.5,
                animation: `fadeUp 1s ${SMOOTH} 0.4s both`,
                ...REDUCED,
              }}
            >
              Run your gas delivery
              <br />
              business like{' '}
              <Box component="span" sx={{ color: '#FFEDD5', textShadow: '0 4px 20px rgba(124,45,18,0.35)' }}>
                clockwork.
              </Box>
            </Typography>

            <Typography
              variant="body1"
              sx={{
                opacity: 0.92, maxWidth: 480, mb: 4, fontSize: 16, lineHeight: 1.6,
                animation: `fadeUp 1s ${SMOOTH} 0.55s both`,
                ...REDUCED,
              }}
            >
              Manage customers, agents, orders, inventory and support, all from one dashboard built for Kenya's gas market.
            </Typography>

            <Stack spacing={2}>
              {features.map((f, i) => (
                <Box
                  key={f.title}
                  sx={{
                    display: 'flex', alignItems: 'center', gap: 2,
                    animation: `fadeUp 0.9s ${SMOOTH} ${0.7 + i * 0.15}s both`,
                    ...REDUCED,
                  }}
                >
                  <Avatar sx={{ bgcolor: '#fff', color: ORANGE_DARK, width: 40, height: 40, boxShadow: '0 6px 18px rgba(124,45,18,0.3)' }}>
                    {React.cloneElement(f.icon, { sx: { fontSize: 20 } })}
                  </Avatar>
                  <Typography variant="body1" sx={{ fontWeight: 700, fontSize: 15 }}>
                    {f.title}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Box>
        </Box>

        {/* Bottom screenshots */}
        <Box>
          <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-end', flexWrap: 'wrap', mb: 4 }}>
            {screenshots.map((s, i) => (
              <Box
                key={s.src}
                component="img"
                src={s.src}
                alt=""
                onError={(e) => { e.target.style.display = 'none'; }}
                sx={{
                  width: { md: 105, lg: 125 },
                  borderRadius: 3,
                  border: '3px solid rgba(255,255,255,0.95)',
                  boxShadow: '0 14px 34px rgba(124,45,18,0.4)',
                  transform: `rotate(${s.rotate}deg)`,
                  animation: `fadeUp 1s ${SMOOTH} ${1 + i * 0.15}s both`,
                  transition: `transform 0.5s ${SMOOTH}`,
                  '&:hover': { transform: 'rotate(0deg) scale(1.08) translateY(-4px)', zIndex: 10 },
                  ...REDUCED,
                }}
              />
            ))}
          </Box>

          <Typography variant="caption" sx={{ opacity: 0.7, fontWeight: 500 }}>
            © {new Date().getFullYear()} Gas Mtaani. All rights reserved.
          </Typography>
        </Box>
      </Box>

      {/* FORM: slides from the right into the center, slowly */}
      <Box
        sx={{
          flex: { xs: '1 1 100%', md: '1 1 45%' },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: { xs: 2, sm: 4, md: 6 },
          position: 'relative',
          zIndex: 1,
          height: '100%',
        }}
      >
        <Paper
          elevation={0}
          sx={{
            width: '100%',
            maxWidth: 420,
            px: { xs: 4, sm: 5 },
            py: { xs: 5, sm: 6 },
            borderRadius: 5,
            bgcolor: 'rgba(255,255,255,0.97)',
            backdropFilter: 'blur(20px)',
            boxShadow: '0 30px 80px rgba(124,45,18,0.45)',
            borderTop: `6px solid ${ORANGE}`,
            animation: `formFromRight 1.8s ${SMOOTH} 0.5s both`,
            willChange: 'transform, opacity',
            ...REDUCED,
          }}
        >
          {/* Mobile logo (left panel is hidden on small screens) */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, justifyContent: 'center', mb: 3, alignItems: 'center', gap: 1.5 }}>
            <Box
              component="img"
              src="/branding/logo-mark.png"
              alt="Gas Mtaani"
              onError={(e) => { e.target.style.display = 'none'; }}
              sx={{ width: 46, height: 46, objectFit: 'contain' }}
            />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 900, lineHeight: 1 }}>Gas Mtaani</Typography>
              <Typography variant="caption" sx={{ color: ORANGE_DARK, fontWeight: 800, fontSize: 9, letterSpacing: 1 }}>
                TRUSTED. DELIVERED. MTAANI.
              </Typography>
            </Box>
          </Box>

          <Typography variant="h5" sx={{ fontWeight: 900, textAlign: 'center', color: INK }}>
            Welcome back
          </Typography>
          <Typography variant="body2" sx={{ color: '#6B7280', textAlign: 'center', mt: 0.5, mb: 4 }}>
            Sign in to your admin account
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 2.5 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <TextField
              fullWidth
              required
              autoFocus
              size="medium"
              label="Phone Number"
              name="phone_number"
              value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
              autoComplete="off"
              placeholder="254712345678"
              sx={{ mb: 2.5, ...inputSx }}
            />

            <TextField
              fullWidth
              required
              size="medium"
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="off"
              sx={inputSx}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" tabIndex={-1} sx={{ color: ORANGE_DARK }}>
                      {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <Button
              type="submit"
              fullWidth
              size="large"
              variant="contained"
              disabled={loading}
              sx={{
                mt: 4,
                height: 54,
                borderRadius: 2.5,
                background: `linear-gradient(135deg, ${ORANGE_LIGHT} 0%, ${ORANGE} 50%, ${ORANGE_DARK} 100%)`,
                color: '#fff',
                fontWeight: 800,
                fontSize: 16,
                letterSpacing: 0.3,
                textTransform: 'none',
                boxShadow: `0 10px 28px ${ORANGE}55`,
                transition: `transform 0.4s ${SMOOTH}, box-shadow 0.4s ${SMOOTH}`,
                '&:hover': {
                  background: `linear-gradient(135deg, ${ORANGE} 0%, ${ORANGE_DARK} 60%, ${ORANGE_DEEP} 100%)`,
                  boxShadow: `0 16px 36px ${ORANGE}75`,
                  transform: 'translateY(-2px)',
                },
                '&:active': { transform: 'translateY(0)' },
                '&.Mui-disabled': { background: `${ORANGE}80`, color: '#fff' },
                ...REDUCED,
              }}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Sign in'}
            </Button>
          </Box>

          <Divider sx={{ my: 4, borderColor: '#FFEDD5' }} />

          <Typography variant="caption" sx={{ color: '#9CA3AF', textAlign: 'center', display: 'block', fontWeight: 600, letterSpacing: 0.3 }}>
            Authorized personnel only
          </Typography>
        </Paper>
      </Box>
    </Box>
  );
}