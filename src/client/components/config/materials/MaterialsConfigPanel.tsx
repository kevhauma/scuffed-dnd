/**
 * Materials Configuration Panel
 *
 * Manages material categories, materials, and material levels with bonuses and values.
 *
 * **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 21.1-21.5**
 */

import { noMatchesMessage } from '../../shared/searchEmptyMessage';
import { Button } from '../../ui/Button/Button';
import { ConfigEmptyState } from '../shared/ConfigEmptyState';
import { ConfigPanelShell, NoConfigurationNotice } from '../shared/ConfigPanelShell';
import { MaterialCategoryCard } from './MaterialCategoryCard';
import { MaterialCategoryFormDialog } from './MaterialCategoryFormDialog';
import { MaterialFormDialog } from './MaterialFormDialog';
import { MaterialLevelFormDialog } from './MaterialLevelFormDialog';
import { useMaterialManager } from './useMaterialManager';

export function MaterialsConfigPanel() {
  const {
    config,
    categories,
    matchingCategories,
    search,
    stats,
    modifiableStats,
    currencyTiers,
    isCategoryDialogOpen,
    setIsCategoryDialogOpen,
    isMaterialDialogOpen,
    setIsMaterialDialogOpen,
    isLevelDialogOpen,
    setIsLevelDialogOpen,
    editingCategoryId,
    editingMaterialId,
    editingMaterialLevelIndex,
    categoryForm,
    materialForm,
    levelForm,
    handleAddCategory,
    handleEditCategory,
    handleDeleteCategory,
    handleSaveCategory,
    handleAddMaterial,
    handleEditMaterial,
    handleDeleteMaterial,
    handleSaveMaterial,
    handleAddLevel,
    handleEditLevel,
    handleDeleteLevel,
    handleSaveLevel,
    blocked,
    dismissBlocked,
  } = useMaterialManager();

  if (!config) {
    return <NoConfigurationNotice />;
  }

  return (
    <ConfigPanelShell
      title="Materials"
      description="Define materials with categories, levels, bonuses, and values"
      actions={
        <Button variant="primary" onClick={handleAddCategory}>
          Add Category
        </Button>
      }
      prerequisites={[
        ...(modifiableStats.length === 0
          ? [
              'No stats a modifier can land on. Add an invested or resource stat to use in tier bonuses.',
            ]
          : []),
        ...(currencyTiers.length === 0
          ? ['No currency tiers configured yet. Add currency tiers first to set material values.']
          : []),
      ]}
      search={categories.length > 0 ? search : undefined}
      blocked={blocked}
      onCloseBlocked={dismissBlocked}
    >
      {categories.length === 0 && (
        <ConfigEmptyState message="No material categories configured yet. Click 'Add Category' to create your first category." />
      )}

      {/* Both nouns, because the predicate reads both: a category survives on its own name *or* on
          holding a material that matched (TICKET-POL-05 review — this said "materials" while what
          it filtered was categories) */}
      {categories.length > 0 && matchingCategories.length === 0 && (
        <ConfigEmptyState message={noMatchesMessage('materials or categories', search.term)} />
      )}

      {matchingCategories.length > 0 && (
        <div className="space-y-4">
          {/* Which materials a category holds is the hook's answer, not a second filter here: a
              search may narrow *inside* a family, and two places deciding that is how a heading's
              count starts disagreeing with the rows under it (TICKET-POL-05) */}
          {matchingCategories.map(({ category, materials }) => (
            <MaterialCategoryCard
              key={category.id}
              category={category}
              materials={materials}
              stats={stats}
              currencyTiers={currencyTiers}
              searchTerm={search.term}
              onEditCategory={handleEditCategory}
              onDeleteCategory={handleDeleteCategory}
              onAddMaterial={() => handleAddMaterial(category.id)}
              onEditMaterial={handleEditMaterial}
              onDeleteMaterial={handleDeleteMaterial}
              onAddLevel={handleAddLevel}
              onEditLevel={handleEditLevel}
              onDeleteLevel={handleDeleteLevel}
            />
          ))}
        </div>
      )}

      <MaterialCategoryFormDialog
        isOpen={isCategoryDialogOpen}
        isEditing={!!editingCategoryId}
        form={categoryForm}
        onClose={() => setIsCategoryDialogOpen(false)}
        onSave={handleSaveCategory}
      />

      <MaterialFormDialog
        isOpen={isMaterialDialogOpen}
        isEditing={!!editingMaterialId}
        form={materialForm}
        onClose={() => setIsMaterialDialogOpen(false)}
        onSave={handleSaveMaterial}
      />

      <MaterialLevelFormDialog
        isOpen={isLevelDialogOpen}
        isEditing={editingMaterialLevelIndex !== null}
        form={levelForm}
        modifiableStats={modifiableStats}
        currencyTiers={currencyTiers}
        onClose={() => setIsLevelDialogOpen(false)}
        onSave={handleSaveLevel}
      />
    </ConfigPanelShell>
  );
}
