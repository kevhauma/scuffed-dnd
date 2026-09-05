/**
 * Material Manager Hook
 *
 * Manages material categories, materials, and levels CRUD operations and form state.
 *
 * **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6**
 */

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { Material, MaterialCategory, MaterialLevel, StatModifier } from '#shared/types';
import { useConfigStore } from '../../../stores/configStore';
import { useSearch } from '../../shared/useSearch';
import { useGuardedDelete } from '../shared/useGuardedDelete';

export interface CategoryFormData {
  name: string;
  description: string;
}

export interface MaterialFormData {
  name: string;
  description: string;
}

export interface LevelFormData {
  level: number;
  name: string;
  bonuses: StatModifier[];
  tierId: string;
  amount: number;
}

export function useMaterialManager() {
  const config = useConfigStore((state) => state.config);
  const addMaterialCategory = useConfigStore((state) => state.addMaterialCategory);
  const updateMaterialCategory = useConfigStore((state) => state.updateMaterialCategory);
  const deleteMaterialCategory = useConfigStore((state) => state.deleteMaterialCategory);
  const addMaterial = useConfigStore((state) => state.addMaterial);
  const updateMaterial = useConfigStore((state) => state.updateMaterial);
  const deleteMaterial = useConfigStore((state) => state.deleteMaterial);

  const { blocked, attemptDelete, dismissBlocked } = useGuardedDelete();

  const [isCategoryDialogOpen, setIsCategoryDialogOpen] = useState(false);
  const [isMaterialDialogOpen, setIsMaterialDialogOpen] = useState(false);
  const [isLevelDialogOpen, setIsLevelDialogOpen] = useState(false);

  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [editingMaterialLevelIndex, setEditingMaterialLevelIndex] = useState<number | null>(null);
  const [currentMaterialId, setCurrentMaterialId] = useState<string | null>(null);
  const [currentCategoryId, setCurrentCategoryId] = useState<string | null>(null);

  const categoryForm = useForm<CategoryFormData>({
    defaultValues: {
      name: '',
      description: '',
    },
  });

  const materialForm = useForm<MaterialFormData>({
    defaultValues: {
      name: '',
      description: '',
    },
  });

  const levelForm = useForm<LevelFormData>({
    defaultValues: {
      level: 1,
      name: '',
      bonuses: [],
      tierId: '',
      amount: 0,
    },
  });

  const categories = config?.materialCategories || [];

  const search = useSearch();
  /**
   * The categories worth drawing, each with the materials worth drawing inside it (TICKET-POL-05)
   *
   * **This section is two levels deep, and a flat filter would answer the wrong question.** A User
   * typing `iron` wants the material, which lives inside a category; a User typing `metals` wants
   * the family. So a category survives on either count, and *which* rule it survived on decides what
   * it holds: a category matched **by its own name** keeps every material in it — narrowing a group
   * you asked for by name would be the search arguing with itself — while one that survived because
   * a material matched shows only the materials that did.
   *
   * The materials are read here rather than in the panel because the panel already reads
   * `config.materials` to fill each card, and having two places decide what a category contains is
   * how the count in a heading starts disagreeing with the rows under it.
   */
  const allMaterials = config?.materials || [];
  const matchingCategories = categories
    .map((category) => {
      const inCategory = allMaterials.filter((material) => material.categoryId === category.id);
      const byName = search.matches(category.name);
      const matchedMaterials = inCategory.filter((material) => search.matches(material.name));
      const materials = byName ? inCategory : matchedMaterials;
      return { category, materials, isMatch: byName || matchedMaterials.length > 0 };
    })
    .filter((entry) => entry.isMatch);

  /**
   * Every stat, in the order the User arranged them
   *
   * What the **cards** need: a modifier is stored as a stat id, and spelling one takes the whole
   * set — including the derived stats the picker will not offer, so a modifier that reached a
   * derived stat by import still renders as `APT: +2` rather than as a raw id.
   */
  const stats = [...(config?.stats ?? [])].sort((a, b) => a.order - b.order);

  /**
   * The stats a tier's modifier may target (Concept 09, TICKET-MAT-01)
   *
   * Invested **and** resource stats, in the order the User arranged them — "+50 max Mana" is the
   * thing this ticket makes expressible. A **derived** stat is left out rather than offered and
   * refused: its formula is its only source, so a modifier there would be a term nothing applies.
   * `engine/validator.ts` reports one that arrives by import anyway.
   */
  const modifiableStats = stats.filter((stat) => stat.formula === undefined);

  const currencyTiers = config?.currencyTiers || [];

  // Category handlers
  const handleAddCategory = () => {
    setEditingCategoryId(null);
    categoryForm.reset({
      name: '',
      description: '',
    });
    setIsCategoryDialogOpen(true);
  };

  const handleEditCategory = (id: string) => {
    const category = categories.find((c) => c.id === id);
    if (!category) return;

    setEditingCategoryId(id);
    categoryForm.reset({
      name: category.name,
      description: category.description,
    });
    setIsCategoryDialogOpen(true);
  };

  const handleDeleteCategory = (id: string) => {
    const category = categories.find((candidate) => candidate.id === id);
    attemptDelete(`Material category ${category?.name ?? id}`, (options) =>
      deleteMaterialCategory(id, options)
    );
  };

  const handleSaveCategory = categoryForm.handleSubmit((data) => {
    const category: MaterialCategory = {
      id: editingCategoryId || crypto.randomUUID(),
      name: data.name,
      description: data.description,
    };

    if (editingCategoryId) {
      updateMaterialCategory(editingCategoryId, category);
    } else {
      addMaterialCategory(category);
    }

    setIsCategoryDialogOpen(false);
  });

  // Material handlers
  const handleAddMaterial = (categoryId: string) => {
    setCurrentCategoryId(categoryId);
    setEditingMaterialId(null);
    materialForm.reset({
      name: '',
      description: '',
    });
    setIsMaterialDialogOpen(true);
  };

  const handleEditMaterial = (id: string) => {
    const material = config?.materials.find((m) => m.id === id);
    if (!material) return;

    setCurrentCategoryId(material.categoryId);
    setEditingMaterialId(id);
    materialForm.reset({
      name: material.name,
      description: material.description,
    });
    setIsMaterialDialogOpen(true);
  };

  const handleDeleteMaterial = (id: string) => {
    const material = config?.materials.find((candidate) => candidate.id === id);
    attemptDelete(`Material ${material?.name ?? id}`, (options) => deleteMaterial(id, options));
  };

  const handleSaveMaterial = materialForm.handleSubmit((data) => {
    if (!currentCategoryId) return;

    const material: Material = {
      id: editingMaterialId || crypto.randomUUID(),
      name: data.name,
      description: data.description,
      categoryId: currentCategoryId,
      levels: editingMaterialId
        ? config?.materials.find((m) => m.id === editingMaterialId)?.levels || []
        : [],
    };

    if (editingMaterialId) {
      updateMaterial(editingMaterialId, material);
    } else {
      addMaterial(material);
    }

    setIsMaterialDialogOpen(false);
  });

  // Material Level handlers
  const handleAddLevel = (materialId: string) => {
    setCurrentMaterialId(materialId);
    setEditingMaterialLevelIndex(null);

    const material = config?.materials.find((m) => m.id === materialId);
    const nextLevel = material ? material.levels.length + 1 : 1;

    levelForm.reset({
      level: nextLevel,
      name: '',
      bonuses: [],
      tierId: currencyTiers[0]?.id || '',
      amount: 0,
    });
    setIsLevelDialogOpen(true);
  };

  const handleEditLevel = (materialId: string, levelIndex: number) => {
    const material = config?.materials.find((m) => m.id === materialId);
    if (!material || !material.levels[levelIndex]) return;

    setCurrentMaterialId(materialId);
    setEditingMaterialLevelIndex(levelIndex);

    const level = material.levels[levelIndex];
    levelForm.reset({
      level: level.level,
      name: level.name,
      bonuses: level.bonuses,
      tierId: level.value.tierId,
      amount: level.value.amount,
    });
    setIsLevelDialogOpen(true);
  };

  const handleDeleteLevel = (materialId: string, levelIndex: number) => {
    const material = config?.materials.find((m) => m.id === materialId);
    if (!material) return;

    const updatedLevels = material.levels.filter((_, idx) => idx !== levelIndex);
    updateMaterial(materialId, { levels: updatedLevels });
  };

  const handleSaveLevel = levelForm.handleSubmit((data) => {
    if (!currentMaterialId) return;

    const material = config?.materials.find((m) => m.id === currentMaterialId);
    if (!material) return;

    const newLevel: MaterialLevel = {
      level: data.level,
      name: data.name,
      bonuses: data.bonuses,
      value: {
        tierId: data.tierId,
        amount: data.amount,
      },
    };

    let updatedLevels: MaterialLevel[];
    if (editingMaterialLevelIndex !== null) {
      updatedLevels = material.levels.map((level, idx) =>
        idx === editingMaterialLevelIndex ? newLevel : level
      );
    } else {
      updatedLevels = [...material.levels, newLevel];
    }

    updateMaterial(currentMaterialId, { levels: updatedLevels });
    setIsLevelDialogOpen(false);
  });

  return {
    blocked,
    dismissBlocked,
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
  };
}
