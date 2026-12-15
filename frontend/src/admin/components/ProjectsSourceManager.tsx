import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Alert } from '@mui/material';
import { PixelButton, PixelInput } from '@/components/pixel';
import { pickProjectsFields } from '@/stores/siteBlockStore';
import { siteBlockApi } from '@/api/siteBlockApi';
import { unwrapApiPayload } from '@/api/browser';
import { getBlockContent } from '@/config/siteBlocks';
import type { ProjectsPageContent, SiteBlock } from '@/api/types';
import useNotification from '../../hooks/useNotification';
import { describeError } from '../utils/errors';
import { ArrayItemActions } from './FrontendConfigManager';
import {
  AdminFormStack,
  AdminPage,
  AdminSection,
} from './ui';

export default function ProjectsSourceManager() {
  const [config, setConfig] = useState<ProjectsPageContent>(() =>
    pickProjectsFields(getBlockContent([], 'projects_page')),
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const notify = useNotification();

  const loadBlocks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await siteBlockApi.fetchBlocks();
      const blocks: SiteBlock[] = unwrapApiPayload(data) || [];
      setConfig(pickProjectsFields(getBlockContent(blocks, 'projects_page')));
      setLoaded(true);
    } catch (cause) {
      setLoaded(false);
      setError(describeError(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

  const setProjectSource = (index: number, value: string) => setConfig((prev) => {
    const sources = [...(prev.github_sources || [])];
    sources[index] = value;
    return { ...prev, github_sources: sources };
  });
  const addProjectSource = () => setConfig((prev) => ({
    ...prev,
    github_sources: [...(prev.github_sources || []), ''],
  }));
  const moveProjectSource = (index: number, offset: number) => setConfig((prev) => {
    const sources = [...(prev.github_sources || [])];
    const to = index + offset;
    if (index < 0 || index >= sources.length || to < 0 || to >= sources.length || index === to) {
      return prev;
    }
    const [moved] = sources.splice(index, 1);
    sources.splice(to, 0, moved);
    return { ...prev, github_sources: sources };
  });
  const removeProjectSource = (index: number) => setConfig((prev) => ({
    ...prev,
    github_sources: (prev.github_sources || []).filter((_, itemIndex) => itemIndex !== index),
  }));

  const handleSave = async () => {
    if (!loaded) return;
    setSaving(true);
    try {
      await siteBlockApi.saveBlocks({
        blocks: [{ name: 'projects_page', content: pickProjectsFields(config) }],
      });
      notify.success('保存成功');
    } catch (cause) {
      notify.error('保存失败: ' + describeError(cause));
    } finally {
      setSaving(false);
    }
  };

  const savingDisabled = !loaded || loading || saving;

  return (
    <AdminPage
      title="项目页管理"
      subtitle="维护项目页展示的 GitHub 仓库源。"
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
            data-testid="project-sources-load-error"
            action={(
              <PixelButton
                variant="ghost"
                color="inherit"
                size="small"
                data-testid="retry-load-project-sources"
                onClick={loadBlocks}
              >
                重试加载
              </PixelButton>
            )}
          >
            配置加载失败{error ? `（${error}）` : ''}，为避免用默认值覆盖线上数据，保存已禁用。
          </Alert>
        )}

        <AdminSection
          title="项目页 GitHub 仓库源"
          actions={(
            <PixelButton
              variant="outline"
              size="small"
              data-testid="add-project-source"
              onClick={addProjectSource}
            >
              添加仓库源
            </PixelButton>
          )}
        >
          <AdminFormStack>
            {(config.github_sources || []).map((source, index, list) => (
              <AdminFormStack key={`project-source-${index}`}>
                <PixelInput
                  fullWidth
                  data-testid={`field-project-source-${index}`}
                  label={`仓库源${index + 1}（用户名或组织名）`}
                  value={source}
                  onChange={(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setProjectSource(index, event.target.value)}
                />
                <ArrayItemActions
                  index={index}
                  length={list.length}
                  testIdPrefix="project-source"
                  onMoveUp={() => moveProjectSource(index, -1)}
                  onMoveDown={() => moveProjectSource(index, 1)}
                  onRemove={() => removeProjectSource(index)}
                />
              </AdminFormStack>
            ))}
          </AdminFormStack>
        </AdminSection>
      </AdminFormStack>
    </AdminPage>
  );
}
