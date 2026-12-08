// 📁 admin-web/src/pages/Login.jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Paper, Typography, TextField, Button, Alert, Avatar,
  CircularProgress, InputAdornment, IconButton,
} from '@mui/material';
import {
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import { adminAuthAPI } from '../services/api';

const ORANGE_BG = '#D96A0A';
const FIELD_BG = '#E9ECF1';
const INK = '#0B1220';

// Motion is disabled for users who asked their device to reduce it
const REDUCED = {
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none !important',
    transition: 'none !important',
    transform: 'none !important',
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

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: FIELD_BG,
      borderRadius: 1.5,
      '& fieldset': { borderColor: 'transparent' },
      '&:hover fieldset': { borderColor: '#CBD2DC' },
      '&.Mui-focused fieldset': { borderColor: INK, borderWidth: 1.5 },
    },
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: ORANGE_BG,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        px: 2,
        py: 4,
        '@keyframes formFromRight': {
          from: { opacity: 0, transform: 'translateX(100vw)' },
          to: { opacity: 1, transform: 'translateX(0)' },
        },
        '@keyframes fadeUp': {
          from: { opacity: 0, transform: 'translateY(12px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
        ...REDUCED,
      }}
    >
      <Typography
        sx={{
          color: INK,
          fontWeight: 900,
          fontSize: { xs: 28, md: 36 },
          textAlign: 'center',
          mb: 2,
          letterSpacing: -0.5,
          animation: 'fadeUp 0.8s ease-out 0.1s both',
          ...REDUCED,
        }}
      >
        Gas Mtaani Admin
      </Typography>

      {/* CHARACTER: centered, dancing GIF (the GIF supplies the motion) */}
      <Box
        sx={{
          width: { xs: 150, md: 220 },
          mb: { xs: 2, md: 3 },
          animation: 'fadeUp 0.8s ease-out 0.3s both',
          ...REDUCED,
        }}
      >
        {charMissing ? (
          <Avatar
            sx={{
              width: { xs: 150, md: 220 },
              height: { xs: 150, md: 220 },
              bgcolor: INK,
              color: '#fff',
              boxShadow: '0 16px 36px rgba(0,0,0,0.25)',
            }}
          >
            <PersonIcon sx={{ fontSize: { xs: 80, md: 120 } }} />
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
              filter: 'drop-shadow(0 16px 24px rgba(0,0,0,0.25))',
            }}
          />
        )}
      </Box>

      {/* FORM: slides in from the right */}
      <Box
        sx={{
          width: '100%',
          maxWidth: 400,
          animation: 'formFromRight 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both',
          ...REDUCED,
        }}
      >
        <Paper
          elevation={0}
          sx={{
            p: { xs: 3, md: 4 },
            borderRadius: 3,
            bgcolor: '#FFFFFF',
            boxShadow: '0 30px 70px rgba(0,0,0,0.22)',
          }}
        >
          <Typography variant="h5" sx={{ fontWeight: 800, color: INK, mb: 3 }}>
            Welcome Back!
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2.5, borderRadius: 1.5 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <Typography variant="body2" sx={{ fontWeight: 700, color: INK, mb: 0.75 }}>
              Phone Number <span style={{ color: '#DC2626' }}>*</span>
            </Typography>
            <TextField
              fullWidth
              required
              autoFocus
              size="small"
              name="phone_number"
              placeholder="254712345678"
              value={form.phone_number}
              onChange={(e) => setForm({ ...form, phone_number: e.target.value })}
              autoComplete="off"
              sx={{ mb: 2.5, ...inputSx }}
            />

            <Typography variant="body2" sx={{ fontWeight: 700, color: INK, mb: 0.75 }}>
              Password <span style={{ color: '#DC2626' }}>*</span>
            </Typography>
            <TextField
              fullWidth
              required
              size="small"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              autoComplete="off"
              sx={inputSx}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword(!showPassword)}
                      edge="end"
                      tabIndex={-1}
                      size="small"
                      sx={{ color: '#6B7280' }}
                    >
                      {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />

            <Button
              type="submit"
              fullWidth
              disabled={loading}
              sx={{
                mt: 3,
                height: 48,
                borderRadius: 1.5,
                bgcolor: INK,
                color: '#fff',
                fontWeight: 700,
                fontSize: 16,
                textTransform: 'none',
                transition: 'transform 0.2s ease, background-color 0.2s ease',
                '&:hover': { bgcolor: '#1F2937', transform: 'translateY(-1px)' },
                '&:active': { transform: 'translateY(0)' },
                '&.Mui-disabled': { bgcolor: '#4B5563', color: '#fff' },
                ...REDUCED,
              }}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Log In'}
            </Button>
          </Box>

          <Typography variant="caption" sx={{ display: 'block', color: '#6B7280', mt: 2.5, lineHeight: 1.5 }}>
            Authorized personnel only. Never share your password with anyone.
          </Typography>
        </Paper>
      </Box>

      <Typography variant="caption" sx={{ color: '#FED7AA', mt: { xs: 3, md: 4 }, fontWeight: 500 }}>
        © {new Date().getFullYear()} Gas Mtaani
      </Typography>
    </Box>
  );
}