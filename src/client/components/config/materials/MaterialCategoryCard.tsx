/**
 * Material Category Card Component
 *
 * Displays a material category with nested materials and their levels.
 *
 * **Validates: Requirements 6.3, 21.1-21.5**
 */

import { useState } from 'react';
import type { CurrencyTier, Material, MaterialCategory, Stat } from '#shared/types';
import { Button } from '../../ui/Button/Button';
import { Card } from '../../ui/Card/Card';
import { Highlight } from '../../ui/Highlight/Highlight';
import { Menu } from '../../ui/Menu/Menu';
import { Text } from '../../ui/Text/Text';
import { editAndDelete } from '../shared/rowActionItems';
import { MaterialCard } from './MaterialCard';

interface MaterialCategoryCardProps {
  category: MaterialCategory;
  materials: Material[];
  /** The ruleset's stats, threaded to each material's tier bonuses (TICKET-MAT-01) */
  stats: Stat[];
  currencyTiers: CurrencyTier[];
  /**
   * What the page is filtered by; blank marks nothing (TICKET-POL-05).
   *
   * Marked on the category's own name and passed down to each material, because a search here
   * matches at either level and the mark is what says which one it was.
   */
  searchTerm?: string;
  onEditCategory: (id: string) => void;
  onDeleteCategory: (id: string) => void;
  onAddMaterial: () => void;
  onEditMaterial: (id: string) => void;
  onDeleteMaterial: (id: string) => void;
  onAddLevel: (materialId: string) => void;
  onEditLevel: (materialId: string, levelIndex: number) => void;
  onDeleteLevel: (materialId: string, levelIndex: number) => void;
}

export function MaterialCategoryCard({
  category,
  materials,
  stats,
  currencyTiers,
  searchTerm = '',
  onEditCategory,
  onDeleteCategory,
  onAddMaterial,
  onEditMaterial,
  onDeleteMaterial,
  onAddLevel,
  onEditLevel,
  onDeleteLevel,
}: MaterialCategoryCardProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <Card variant="bordered" className="p-4">
      {/* Category Header */}
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-sm px-2 py-1"
            >
              {isExpanded ? '▼' : '▶'}
            </Button>
            <Text variant="h5" as="h3">
              <Highlight text={category.name} term={searchTerm} />
            </Text>
            <Text variant="body-small-secondary" className="ml-2">
              ({materials.length} material{materials.length !== 1 ? 's' : ''})
            </Text>
          </div>
          {category.description && (
            <Text variant="body-small-secondary" as="p" className="ml-10 mt-1">
              {category.description}
            </Text>
          )}
        </div>
        <Menu
          label={`Actions for ${category.name}`}
          items={[
            { label: 'Add Material', onSelect: onAddMaterial },
            ...editAndDelete({
              onEdit: () => onEditCategory(category.id),
              onDelete: () => onDeleteCategory(category.id),
            }),
          ]}
          className="shrink-0"
        />
      </div>

      {/* Materials List */}
      {isExpanded && (
        <div className="ml-10 mt-4 space-y-3">
          {materials.length === 0 ? (
            <Text variant="body-small-secondary" className="italic">
              No materials in this category yet.
            </Text>
          ) : (
            materials.map((material) => (
              <MaterialCard
                key={material.id}
                material={material}
                stats={stats}
                currencyTiers={currencyTiers}
                searchTerm={searchTerm}
                onEdit={onEditMaterial}
                onDelete={onDeleteMaterial}
                onAddLevel={onAddLevel}
                onEditLevel={onEditLevel}
                onDeleteLevel={onDeleteLevel}
              />
            ))
          )}
        </div>
      )}
    </Card>
  );
}
