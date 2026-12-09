import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, TextField, Button, Alert,
  CircularProgress, InputAdornment, IconButton, Divider, Stack,
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  LocalShipping as TruckIcon,
  Verified as VerifiedIcon,
  Bolt as BoltIcon,
} from '@mui/icons-material';
import { adminAuthAPI } from '../services/api';

const ORANGE = '#F97316';
const ORANGE_LIGHT = '#FB923C';
const ORANGE_DARK = '#EA580C';
const ORANGE_DEEP = '#C2410C';
const INK = '#FFFFFF'; 
const FIELD_BG = 'rgba(255, 255, 255, 0.15)'; // Translucent input backgrounds

const SMOOTH = 'cubic-bezier(0.16, 1, 0.3, 1)';

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ phone_number: '', password: '' });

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

  // Futuristic translucent input styling
  const inputSx = {
    '& .MuiInputLabel-root': {
      color: 'rgba(255,255,255,0.7)',
    },
    '& .MuiInputLabel-root.Mui-focused': {
      color: '#fff',
    },
    '& .MuiOutlinedInput-root': {
      bgcolor: FIELD_BG,
      color: '#fff',
      borderRadius: 2,
      backdropFilter: 'blur(10px)',
      transition: `all 0.4s ${SMOOTH}`,
      '& fieldset': { borderColor: 'rgba(255,255,255,0.3)' },
      '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.6)' },
      '&.Mui-focused': { 
        bgcolor: 'rgba(255,255,255,0.25)',
        boxShadow: `0 0 0 4px rgba(255,255,255,0.2)` 
      },
      '&.Mui-focused fieldset': { borderColor: '#fff', borderWidth: 2 },
    },
  };

  return (
    <Box
      sx={{
        height: '100vh',
        width: '100%',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        bgcolor: ORANGE,
        '@keyframes formFromRight': {
          from: { opacity: 0, transform: 'translateX(100px)' },
          to: { opacity: 1, transform: 'translateX(0)' },
        },
      }}
    >
      {/* FIXED FULL SCREEN BACKGROUND */}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: `linear-gradient(135deg, ${ORANGE_LIGHT} 0%, ${ORANGE} 40%, ${ORANGE_DARK} 75%, ${ORANGE_DEEP} 100%)`,
          zIndex: 0,
          overflow: 'hidden',
        }}
      >
        <Box
          component="img"
          src="/marketing/feature-graphic.png"
          alt=""
          onError={(e) => { e.target.style.display = 'none'; }}
          sx={{
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            objectFit: 'cover', opacity: 0.1, mixBlendMode: 'luminosity',
          }}
        />

        {/* 3D Character hovering in the center */}
        <Box
          component="img"
          src="/marketing/login-character.gif"
          alt=""
          onError={(e) => { e.target.style.display = 'none'; }}
          sx={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: { md: 320, lg: 420 }, // Made slightly larger so the glass effect pops over it
            opacity: 0.9,
            filter: 'drop-shadow(0 20px 40px rgba(124,45,18,0.4))',
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />
      </Box>

      {/* LEFT SIDE: STATIC BRANDING */}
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
          minWidth: 0, 
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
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

        <Box sx={{ py: 4 }}>
          <Typography
            variant="h3"
            sx={{
              fontWeight: 900, mb: 2, lineHeight: 1.15, letterSpacing: -0.5,
              textShadow: '0 2px 10px rgba(124,45,18,0.2)',
              fontSize: { md: 'clamp(2.5rem, 3.5vw, 3.5rem)' },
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
              opacity: 0.92, maxWidth: 450, mb: 4, fontSize: 16, lineHeight: 1.6,
              textShadow: '0 1px 4px rgba(124,45,18,0.2)',
            }}
          >
            Manage customers, agents, orders, inventory and support, all from one dashboard built for Kenya's gas market.
          </Typography>

          <Stack spacing={2}>
            {features.map((f) => (
              <Box key={f.title} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ bgcolor: '#fff', color: ORANGE_DARK, borderRadius: '50%', p: 1, display: 'flex', boxShadow: '0 6px 18px rgba(124,45,18,0.3)' }}>
                  {React.cloneElement(f.icon, { sx: { fontSize: 20 } })}
                </Box>
                <Typography variant="body1" sx={{ fontWeight: 700, fontSize: 15, textShadow: '0 1px 4px rgba(124,45,18,0.2)' }}>
                  {f.title}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>

        <Box>
          <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-end', flexWrap: 'wrap', mb: 4 }}>
            {screenshots.map((s) => (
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
                  transition: `transform 0.5s ${SMOOTH}`,
                  '&:hover': { transform: 'rotate(0deg) scale(1.08) translateY(-4px)', zIndex: 10 },
                }}
              />
            ))}
          </Box>

          <Typography variant="caption" sx={{ opacity: 0.7, fontWeight: 500 }}>
            © {new Date().getFullYear()} Gas Mtaani. All rights reserved.
          </Typography>
        </Box>
      </Box>

      {/* FORM: FUTURISTIC GLASSMORPHISM */}
      <Box
        sx={{
          flex: { xs: '1 1 100%', md: '0 0 45%' },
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
            // Glassmorphism styles
            bgcolor: 'rgba(255, 255, 255, 0.1)', 
            backdropFilter: 'blur(24px) saturate(150%)',
            WebkitBackdropFilter: 'blur(24px) saturate(150%)',
            border: '1px solid rgba(255, 255, 255, 0.3)',
            boxShadow: '0 30px 60px rgba(0, 0, 0, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
            animation: `formFromRight 1.2s ${SMOOTH} both`,
            willChange: 'transform, opacity',
          }}
        >
          {/* Mobile logo */}
          <Box sx={{ display: { xs: 'flex', md: 'none' }, justifyContent: 'center', mb: 3, alignItems: 'center', gap: 1.5 }}>
            <Box
              component="img"
              src="/branding/logo-mark.png"
              alt="Gas Mtaani"
              onError={(e) => { e.target.style.display = 'none'; }}
              sx={{ width: 46, height: 46, objectFit: 'contain' }}
            />
            <Box>
              <Typography variant="h6" sx={{ color: '#fff', fontWeight: 900, lineHeight: 1 }}>Gas Mtaani</Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', fontWeight: 800, fontSize: 9, letterSpacing: 1 }}>
                TRUSTED. DELIVERED. MTAANI.
              </Typography>
            </Box>
          </Box>

          <Typography variant="h5" sx={{ fontWeight: 900, textAlign: 'center', color: INK }}>
            Welcome back
          </Typography>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center', mt: 0.5, mb: 4 }}>
            Sign in to your admin account
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 2.5, backdropFilter: 'blur(10px)' }}>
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
                    <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" tabIndex={-1} sx={{ color: 'rgba(255,255,255,0.7)' }}>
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
                // Bright white button to contrast the dark glass
                bgcolor: '#fff',
                color: ORANGE_DARK,
                fontWeight: 900,
                fontSize: 16,
                letterSpacing: 0.5,
                textTransform: 'none',
                boxShadow: `0 10px 28px rgba(0,0,0,0.2)`,
                transition: `transform 0.4s ${SMOOTH}, box-shadow 0.4s ${SMOOTH}`,
                '&:hover': {
                  bgcolor: '#FFEDD5',
                  boxShadow: `0 16px 36px rgba(0,0,0,0.3)`,
                  transform: 'translateY(-2px)',
                },
                '&:active': { transform: 'translateY(0)' },
                '&.Mui-disabled': { bgcolor: 'rgba(255,255,255,0.5)', color: 'rgba(0,0,0,0.3)' },
              }}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Sign in'}
            </Button>
          </Box>

          <Divider sx={{ my: 4, borderColor: 'rgba(255,255,255,0.2)' }} />

          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', textAlign: 'center', display: 'block', fontWeight: 600, letterSpacing: 0.5 }}>
            Authorized personnel only
          </Typography>
        </Paper>
      </Box>
    </Box>
  );
}