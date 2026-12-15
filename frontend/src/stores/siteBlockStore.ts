import { create } from 'zustand';
import { unwrapApiPayload } from '@/api/browser';
import { getBlockContent, SITE_BLOCK_DEFAULTS } from '@/config/siteBlocks';
import { siteBlockApi } from '@/api/siteBlockApi';
import { withLoading } from '@/api/withLoading';
import type {
  HomeContent,
  ProjectsPageContent,
  SiteBlock,
  SiteBlockForm,
  SiteBlockPayload,
} from '@/api/types';

const HOME_FIELD_KEYS = ['title', 'subtitle', 'github_calendar_url'] as const;

const pickHomeFields = (source: HomeContent = {}): HomeContent =>
  HOME_FIELD_KEYS.reduce<HomeContent>((acc, key) => {
    acc[key] = source[key] ?? SITE_BLOCK_DEFAULTS.home[key] ?? '';
    return acc;
  }, {});

const pickProjectsFields = (source: Partial<ProjectsPageContent> = {}): ProjectsPageContent => {
  const defaults = SITE_BLOCK_DEFAULTS.projects_page;
  const sources = Array.isArray(source.github_sources)
    ? source.github_sources.map((item) => String(item || '').trim()).filter(Boolean)
    : [];
  return {
    github_username: source.github_username ?? defaults.github_username,
    github_sources: sources.length > 0 ? sources : defaults.github_sources,
    per_page: source.per_page ?? defaults.per_page,
    sort: source.sort ?? defaults.sort,
    empty_text: source.empty_text ?? defaults.empty_text,
    error_text: source.error_text ?? defaults.error_text,
  };
};

const createInitialForm = (): SiteBlockForm => ({
  home: pickHomeFields(SITE_BLOCK_DEFAULTS.home),
  sidebar: { ...SITE_BLOCK_DEFAULTS.sidebar },
});

const normalizeBlocksToForm = (blocks: SiteBlock[]): SiteBlockForm => {
  const home: HomeContent = getBlockContent(blocks, 'home');
  return {
    home: pickHomeFields(home),
    sidebar: getBlockContent(blocks, 'sidebar'),
  };
};

export interface SiteBlockState {
  blocks: SiteBlock[];
  form: SiteBlockForm;
  loading: boolean;
  saving: boolean;
  error: string | null;
  loaded: boolean;

  fetchBlocks: () => Promise<SiteBlock[]>;
  updateForm: (updater: SiteBlockForm | ((prev: SiteBlockForm) => SiteBlockForm)) => void;
  saveBlocks: () => Promise<void>;
}

const useSiteBlockStore = create<SiteBlockState>()((set, get) => ({
  blocks: [],
  form: createInitialForm(),
  loading: false,
  saving: false,
  error: null,
  loaded: false,

  fetchBlocks: async () => {
    try {
      return await withLoading(set, 'loading', 'error', async () => {
        const data = await siteBlockApi.fetchBlocks();
        const blocks: SiteBlock[] = unwrapApiPayload(data) || [];
        set({ blocks, form: normalizeBlocksToForm(blocks), loaded: true });
        return blocks;
      });
    } catch (error) {
      set({ loaded: false });
      throw error;
    }
  },

  updateForm: (updater) => {
    if (typeof updater === 'function') {
      set((state) => ({ form: updater(state.form) }));
    } else {
      set({ form: updater });
    }
  },

  saveBlocks: async () => {
    if (!get().loaded) {
      throw new Error('配置尚未加载成功，已阻止保存以免覆盖线上数据');
    }

    await withLoading(set, 'saving', 'error', async () => {
      const { form } = get();
      const payload: SiteBlockPayload = {
        blocks: [
          { name: 'home', content: pickHomeFields(form.home) },
          { name: 'sidebar', content: form.sidebar },
        ],
      };
      await siteBlockApi.saveBlocks(payload);
    });
  },
}));

export { pickHomeFields, pickProjectsFields };
export default useSiteBlockStore;
