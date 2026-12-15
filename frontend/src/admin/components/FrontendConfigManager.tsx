import { useCallback, useEffect } from 'react';
import type { ChangeEvent } from 'react';
import { Alert, MenuItem, Stack } from '@mui/material';
import { PixelButton, PixelInput } from '@/components/pixel';
import useSiteBlockStore from '@/stores/siteBlockStore';
import useNotification from '../../hooks/useNotification';
import AvatarsManager from './AvatarsManager';
import { describeError } from '../utils/errors';
import {
  AdminFormStack,
  AdminPage,
  AdminSection,
} from './ui';
import type {
  SidebarContent,
  SiteBlockForm,
  SocialLinkType,
} from '@/api/types';
const SOCIAL_LINK_TYPE_OPTIONS: Array<{ value: SocialLinkType; label: string }> = [
  { value: 'github', label: 'GitHub' },
  { value: 'email', label: '邮件' },
  { value: 'wechat', label: '微信' },
  { value: 'qq', label: 'QQ' },
  { value: 'phone', label: '电话' },
  { value: 'other', label: '普通链接' },
];

type SidebarArrayKey = keyof SidebarContent;

type SidebarItem<K extends SidebarArrayKey> = NonNullable<SidebarContent[K]>[number];

const withSidebarItems = (
  prev: SiteBlockForm,
  arrayKey: SidebarArrayKey,
  items: unknown[],
): SiteBlockForm => ({
  ...prev,
  sidebar: { ...prev.sidebar, [arrayKey]: items } as SidebarContent,
});

const updateArrayField = <K extends SidebarArrayKey, F extends keyof SidebarItem<K>>(
  arrayKey: K,
  index: number,
  field: F,
  value: SidebarItem<K>[F],
) => (prev: SiteBlockForm): SiteBlockForm => {
  const nextItems = [...(prev.sidebar[arrayKey] || [])] as SidebarItem<K>[];
  nextItems[index] = { ...nextItems[index], [field]: value } as SidebarItem<K>;
  return withSidebarItems(prev, arrayKey, nextItems);
};

const addArrayItem = <K extends SidebarArrayKey>(
  arrayKey: K,
  defaultItem: SidebarItem<K>,
) => (prev: SiteBlockForm): SiteBlockForm => withSidebarItems(prev, arrayKey, [
  ...(prev.sidebar[arrayKey] || []),
  defaultItem,
]);

const removeArrayItem = (arrayKey: SidebarArrayKey, index: number) => (prev: SiteBlockForm): SiteBlockForm => {
  const items = prev.sidebar[arrayKey] || [];
  if (index < 0 || index >= items.length) {
    return prev;
  }
  const nextItems = items.filter((_, itemIndex) => itemIndex !== index);
  return withSidebarItems(prev, arrayKey, nextItems);
};

const moveArrayItem = (arrayKey: SidebarArrayKey, from: number, to: number) => (prev: SiteBlockForm): SiteBlockForm => {
  const items = prev.sidebar[arrayKey] || [];
  if (from < 0 || from >= items.length || to < 0 || to >= items.length || from === to) {
    return prev;
  }
  const nextItems = [...items];
  const [moved] = nextItems.splice(from, 1);
  nextItems.splice(to, 0, moved);
  return withSidebarItems(prev, arrayKey, nextItems);
};

export interface ArrayItemActionsProps {
  index: number;
  length: number;
  testIdPrefix: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

export function ArrayItemActions({
  index,
  length,
  testIdPrefix,
  onMoveUp,
  onMoveDown,
  onRemove,
}: ArrayItemActionsProps) {
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <PixelButton
        variant="outline"
        size="small"
        data-testid={`move-up-${testIdPrefix}-${index}`}
        onClick={onMoveUp}
        disabled={index === 0}
      >
        上移
      </PixelButton>
      <PixelButton
        variant="outline"
        size="small"
        data-testid={`move-down-${testIdPrefix}-${index}`}
        onClick={onMoveDown}
        disabled={index === length - 1}
      >
        下移
      </PixelButton>
      <PixelButton
        variant="outline"
        size="small"
        color="error"
        data-testid={`remove-${testIdPrefix}-${index}`}
        onClick={onRemove}
      >
        删除
      </PixelButton>
    </Stack>
  );
}

export default function FrontendConfigManager() {
  const {
    form,
    loading,
    saving,
    error,
    loaded,
    fetchBlocks,
    updateForm,
    saveBlocks,
  } = useSiteBlockStore();

  const notify = useNotification();

  const loadBlocks = useCallback(() => fetchBlocks().catch(() => {}), [fetchBlocks]);

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

  const setField = (section: 'home', field: keyof SiteBlockForm['home'], value: string) => {
    updateForm((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const setSidebarSocialField = (index: number, field: 'label' | 'href' | 'type', value: string) => updateForm(updateArrayField('social_links', index, field, value));
  const addSidebarSocialLink = () => updateForm(addArrayItem('social_links', { type: 'other', label: '', href: '' }));
  const removeSidebarSocialLink = (index: number) => updateForm(removeArrayItem('social_links', index));
  const moveSidebarSocialLink = (index: number, offset: number) => updateForm(moveArrayItem('social_links', index, index + offset));

  const setSidebarEducationField = (index: number, field: 'school' | 'period', value: string) => updateForm(updateArrayField('education', index, field, value));
  const addSidebarEducationItem = () => updateForm(addArrayItem('education', { school: '', period: '' }));
  const removeSidebarEducationItem = (index: number) => updateForm(removeArrayItem('education', index));
  const moveSidebarEducationItem = (index: number, offset: number) => updateForm(moveArrayItem('education', index, index + offset));
  const setSidebarEducationPoints = (index: number, value: string) => updateForm(updateArrayField('education', index, 'points', value.split('\n').map((line) => line.trim()).filter(Boolean)));

  const setSidebarTechField = (index: number, field: 'name', value: string) => updateForm(updateArrayField('tech_stack', index, field, value));
  const addSidebarTechItem = () => updateForm(addArrayItem('tech_stack', { name: '' }));
  const removeSidebarTechItem = (index: number) => updateForm(removeArrayItem('tech_stack', index));
  const moveSidebarTechItem = (index: number, offset: number) => updateForm(moveArrayItem('tech_stack', index, index + offset));

  const handleSave = async () => {
    try {
      await saveBlocks();
      notify.success('保存成功');
    } catch (error) {
      notify.error('保存失败: ' + describeError(error));
    }
  };

  const savingDisabled = !loaded || loading || saving;

  return (
    <AdminPage
      title="左侧内容栏管理"
      subtitle="只维护当前前台左侧内容栏真实生效字段，避免保留无效旧配置。"
      actions={(
        <PixelButton onClick={handleSave} disabled={savingDisabled}>
          保存配置
        </PixelButton>
      )}
    >
      <AdminFormStack spacing={3}>
        {!loaded && !loading && (
          <Alert
            severity="error"
            data-testid="site-blocks-load-error"
            action={(
              <PixelButton
                variant="ghost"
                color="inherit"
                size="small"
                data-testid="retry-load-site-blocks"
                onClick={loadBlocks}
              >
                重试加载
              </PixelButton>
            )}
          >
            配置加载失败{error ? `（${error}）` : ''}，为避免用默认值覆盖线上数据，保存已禁用。
          </Alert>
        )}

        <AdminSection title="头像管理">
          <AvatarsManager />
        </AdminSection>

        <AdminSection title="左侧内容栏基础信息">
          <AdminFormStack>
            <PixelInput
              fullWidth
              label="首页标题"
              data-testid="field-home-title"
              value={form.home.title || ''}
              onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField('home', 'title', event.target.value)}
            />
            <PixelInput
              fullWidth
              label="首页副标题"
              value={form.home.subtitle || ''}
              onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField('home', 'subtitle', event.target.value)}
            />
            <PixelInput
              fullWidth
              label="GitHub 日历源"
              value={form.home.github_calendar_url || ''}
              onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField('home', 'github_calendar_url', event.target.value)}
            />
          </AdminFormStack>
        </AdminSection>

        <AdminSection
          title="侧边栏社交链接"
          actions={(
            <PixelButton
              variant="outline"
              size="small"
              data-testid="add-sidebar-social-link"
              onClick={addSidebarSocialLink}
            >
              添加社交链接
            </PixelButton>
          )}
        >
          <AdminFormStack>
            {(form.sidebar.social_links || []).map((item, index, list) => (
              <AdminFormStack key={`social-${index}`}>
                <PixelInput
                  fullWidth
                  data-testid={`field-sidebar-social-label-${index}`}
                  label={`链接${index + 1}名称`}
                  value={item.label || ''}
                  onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setSidebarSocialField(index, 'label', event.target.value)}
                />
                <PixelInput
                  fullWidth
                  data-testid={`field-sidebar-social-href-${index}`}
                  label={`链接${index + 1}地址`}
                  value={item.href || ''}
                  onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setSidebarSocialField(index, 'href', event.target.value)}
                />
                <PixelInput
                  fullWidth
                  select
                  data-testid={`field-sidebar-social-type-${index}`}
                  label={`链接${index + 1}图标类型`}
                  value={item.type || 'other'}
                  onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setSidebarSocialField(index, 'type', event.target.value)}
                >
                  {SOCIAL_LINK_TYPE_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </PixelInput>
                <ArrayItemActions
                  index={index}
                  length={list.length}
                  testIdPrefix="sidebar-social"
                  onMoveUp={() => moveSidebarSocialLink(index, -1)}
                  onMoveDown={() => moveSidebarSocialLink(index, 1)}
                  onRemove={() => removeSidebarSocialLink(index)}
                />
              </AdminFormStack>
            ))}
          </AdminFormStack>
        </AdminSection>

        <AdminSection
          title="侧边栏经历（学校/实习）"
          actions={(
            <PixelButton
              variant="outline"
              size="small"
              data-testid="add-sidebar-education-item"
              onClick={addSidebarEducationItem}
            >
              添加经历
            </PixelButton>
          )}
        >
          <AdminFormStack>
            {(form.sidebar.education || []).map((item, index, list) => (
              <AdminFormStack key={`edu-${index}`}>
                <PixelInput
                  fullWidth
                  data-testid={`field-sidebar-education-school-${index}`}
                  label={`经历${index + 1}名称（学校/实习）`}
                  value={item.school || ''}
                  onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setSidebarEducationField(index, 'school', event.target.value)}
                />
                <PixelInput
                  fullWidth
                  data-testid={`field-sidebar-education-period-${index}`}
                  label={`经历${index + 1}时间`}
                  value={item.period || ''}
                  onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setSidebarEducationField(index, 'period', event.target.value)}
                />
                <PixelInput
                  fullWidth
                  multiline
                  minRows={2}
                  data-testid={`field-sidebar-education-points-${index}`}
                  label={`经历${index + 1}要点（每行一条）`}
                  value={(item.points || []).join('\n')}
                  onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setSidebarEducationPoints(index, event.target.value)}
                />
                <ArrayItemActions
                  index={index}
                  length={list.length}
                  testIdPrefix="sidebar-education"
                  onMoveUp={() => moveSidebarEducationItem(index, -1)}
                  onMoveDown={() => moveSidebarEducationItem(index, 1)}
                  onRemove={() => removeSidebarEducationItem(index)}
                />
              </AdminFormStack>
            ))}
          </AdminFormStack>
        </AdminSection>

        <AdminSection
          title="侧边栏技术栈"
          actions={(
            <PixelButton
              variant="outline"
              size="small"
              data-testid="add-sidebar-tech-item"
              onClick={addSidebarTechItem}
            >
              添加技术项
            </PixelButton>
          )}
        >
          <AdminFormStack>
            {(form.sidebar.tech_stack || []).map((item, index, list) => (
              <AdminFormStack key={`tech-${index}`}>
                <PixelInput
                  fullWidth
                  data-testid={`field-sidebar-tech-name-${index}`}
                  label={`技术${index + 1}名称`}
                  value={item.name || ''}
                  onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setSidebarTechField(index, 'name', event.target.value)}
                />
                <ArrayItemActions
                  index={index}
                  length={list.length}
                  testIdPrefix="sidebar-tech"
                  onMoveUp={() => moveSidebarTechItem(index, -1)}
                  onMoveDown={() => moveSidebarTechItem(index, 1)}
                  onRemove={() => removeSidebarTechItem(index)}
                />
              </AdminFormStack>
            ))}
          </AdminFormStack>
        </AdminSection>
      </AdminFormStack>
    </AdminPage>
  );
}
