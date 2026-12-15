'use client';

import type { ReactNode, SyntheticEvent } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Box, AppBar, Toolbar, Typography, Tabs, Tab, useMediaQuery, Divider } from '@mui/material';
import type { TabsProps } from '@mui/material';
import { Database, FileText, Github, MessageSquare, PenTool, Settings, LogOut } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { clearAuth } from '../utils/auth';
import { PixelButton } from '@/components/pixel';
import { authApi } from '../../api/authApi';
import { colors, typography } from '../../components/pixel/tokens';
import NotificationSnackbar from '../../components/NotificationSnackbar';
import useNotification from '../../hooks/useNotification';

interface AdminTab {
  label: string;
  path: string;
  icon: LucideIcon;
}

const tabList: AdminTab[] = [
  { label: 'Sidebar', path: '/admin/sidebar', icon: Settings },
  { label: 'Articles', path: '/admin/articles', icon: FileText },
  { label: 'Comments', path: '/admin/comments', icon: MessageSquare },
  { label: 'Project', path: '/admin/projects', icon: Github },
  { label: 'Drawing', path: '/admin/drawing', icon: PenTool },
  { label: 'Data', path: '/admin/data', icon: Database },
];

type TabOrientation = NonNullable<TabsProps['orientation']>;

interface AdminLayoutProps {
  children?: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useMediaQuery('(max-width:900px)');
  const tabValue = tabList.findIndex(tab => pathname === tab.path);

  const notify = useNotification();

  const handleTabChange = (_event: SyntheticEvent, idx: number) => {
    router.push(tabList[idx].path);
  };

  const handleLogout = async () => {
    await authApi.logout().catch(() => undefined);
    clearAuth();
    router.replace('/');
  };

  const renderTabs = (orientation: TabOrientation = 'vertical') => (
    <Tabs
      orientation={orientation}
      value={tabValue === -1 ? 0 : tabValue}
      onChange={handleTabChange}
      variant="scrollable"
      allowScrollButtonsMobile
      slotProps={{
        indicator: {
          sx: orientation === 'vertical'
            ? { left: 0, width: 3, bgcolor: 'primary.main' }
            : { height: 3 },
        },
      }}
    >
      {tabList.map(tab => {
        const Icon = tab.icon;
        return (
          <Tab
            key={tab.path}
            icon={<Icon size={18} />}
            iconPosition="start"
            label={tab.label}
            sx={{
              px: orientation === 'vertical' ? 3 : 2,
              py: orientation === 'vertical' ? 2 : 1,
              minHeight: 48,
              fontFamily: typography.fontFamily.mono,
              fontSize: typography.fontSize.sm,
              color: colors.text.secondary,
              '&.Mui-selected': {
                color: colors.accent.blue,
                bgcolor: colors.interactive.hover,
              },
              '&:hover': {
                bgcolor: colors.interactive.hover,
              },
            }}
          />
        );
      })}
    </Tabs>
  );

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: colors.bg.primary }}>
      <AppBar position="static">
        <Toolbar
          sx={{
            minHeight: '56px !important',
            borderBottom: `1px solid ${colors.border.default}`,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ color: colors.accent.blue }}>▌</Box>
            <Typography
              variant="h6"
              sx={{
                fontFamily: typography.fontFamily.mono,
                fontWeight: 600,
                letterSpacing: 1,
              }}
            >
              Admin Panel
            </Typography>
          </Box>
          <Box sx={{ flexGrow: 1 }} />
          <PixelButton
            variant="ghost"
            color="inherit"
            onClick={handleLogout}
            startIcon={<LogOut size={16} />}
            sx={{
              fontFamily: typography.fontFamily.mono,
              fontSize: typography.fontSize.sm,
              color: colors.text.secondary,
              '&:hover': {
                color: undefined,
              },
            }}
          >
            Logout
          </PixelButton>
        </Toolbar>
      </AppBar>

      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          minHeight: `calc(100vh - 56px)`,
        }}
      >
        {!isMobile && (
          <Box
            sx={{
              width: 220,
              bgcolor: colors.bg.secondary,
              borderRight: `1px solid ${colors.border.default}`,
              pt: 2,
              minHeight: `calc(100vh - 56px)`,
            }}
          >
            {renderTabs('vertical')}
          </Box>
        )}

        <Box
          sx={{
            flex: 1,
            width: '100%',
            bgcolor: colors.bg.primary,
            overflowY: 'auto',
          }}
        >
          {isMobile && (
            <Box
              sx={{
                bgcolor: colors.bg.secondary,
                borderBottom: `1px solid ${colors.border.default}`,
              }}
            >
              {renderTabs('horizontal')}
              <Divider />
            </Box>
          )}

          <Box
            sx={{
              width: '100%',
              maxWidth: '1200px',
              mx: 'auto',
              px: { xs: 2, sm: 4 },
              py: { xs: 3, md: 4 },
            }}
          >
            {children}
          </Box>
        </Box>
      </Box>

      <NotificationSnackbar
        open={notify.open}
        onClose={notify.hide}
        message={notify.message}
        severity={notify.severity}
      />
    </Box>
  );
}
