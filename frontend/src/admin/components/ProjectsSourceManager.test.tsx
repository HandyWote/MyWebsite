import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectsSourceManager from './ProjectsSourceManager';
import { browserApi } from '../../api/browser';
import type { SiteBlockPayload } from '@/api/types';

vi.mock('../../api/browser', () => ({
  browserApi: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    upload: vi.fn(),
    uploadFiles: vi.fn(),
    download: vi.fn(),
  },
  unwrapApiPayload: (r?: { data?: unknown } | null) => r?.data ?? r,
  getApiMessage: (r?: { msg?: string; message?: string } | null, fb = '') => r?.msg || r?.message || fb,
  ApiError: class ApiError extends Error {
    status: number;

    constructor(status: number, message: string) {
      super(message);
      this.status = status;
      this.name = 'ApiError';
    }
  },
}));

vi.mock('../../hooks/useNotification', () => ({
  default: () => ({
    open: false,
    message: '',
    severity: 'info',
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    show: vi.fn(),
    hide: vi.fn(),
  }),
}));

const api = vi.mocked(browserApi);

const BLOCKS = [{
  name: 'projects_page',
  content: {
    github_username: 'HandyWote',
    github_sources: ['HandyWote', 'UN-Self'],
    per_page: 100,
    sort: 'updated',
    empty_text: 'No projects found.',
    error_text: 'Failed to fetch projects.',
  },
}];

const submittedPayload = (): SiteBlockPayload => {
  const payload = api.put.mock.calls[0][1];
  if (!payload) throw new Error('no site-block payload was submitted');
  return payload as SiteBlockPayload;
};

describe('ProjectsSourceManager', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    api.get.mockClear();
    api.put.mockClear();
    api.get.mockResolvedValue(BLOCKS);
    api.put.mockResolvedValue(null);
  });

  it('加载后渲染现有仓库源列表', async () => {
    render(<ProjectsSourceManager />);

    await waitFor(() => {
      expect(screen.getByLabelText('仓库源1（用户名或组织名）')).toHaveValue('HandyWote');
    });
    expect(screen.getByLabelText('仓库源2（用户名或组织名）')).toHaveValue('UN-Self');
  });

  it('添加仓库源后出现新的空输入', async () => {
    const user = userEvent.setup();
    render(<ProjectsSourceManager />);

    await waitFor(() => {
      expect(screen.getByLabelText('仓库源1（用户名或组织名）')).toHaveValue('HandyWote');
    });

    await user.click(screen.getByTestId('add-project-source'));

    expect(screen.getByLabelText('仓库源3（用户名或组织名）')).toHaveValue('');
  });

  it('删除仓库源后该条不再渲染', async () => {
    const user = userEvent.setup();
    render(<ProjectsSourceManager />);

    await waitFor(() => {
      expect(screen.getByLabelText('仓库源2（用户名或组织名）')).toHaveValue('UN-Self');
    });

    await user.click(screen.getByTestId('remove-project-source-1'));

    expect(screen.queryByLabelText('仓库源2（用户名或组织名）')).not.toBeInTheDocument();
    expect(screen.getByLabelText('仓库源1（用户名或组织名）')).toHaveValue('HandyWote');
  });

  it('保存时只 PUT projects_page 块', async () => {
    const user = userEvent.setup();
    render(<ProjectsSourceManager />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '保存配置' })).toBeEnabled();
    });

    await user.click(screen.getByRole('button', { name: '保存配置' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalled();
    });

    expect(api.put).toHaveBeenCalledWith('/api/admin/site-blocks', expect.anything());
    const payload = submittedPayload();
    expect(payload.blocks).toHaveLength(1);
    expect(payload.blocks[0]).toEqual({
      name: 'projects_page',
      content: expect.objectContaining({
        github_sources: ['HandyWote', 'UN-Self'],
      }),
    });
  });

  it('加载失败时禁用保存且不发起 PUT', async () => {
    api.get.mockRejectedValue(new Error('network down'));
    render(<ProjectsSourceManager />);

    await waitFor(() => {
      expect(screen.getByTestId('project-sources-load-error')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: '保存配置' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '保存配置' }));
    expect(api.put).not.toHaveBeenCalled();
  });
});
