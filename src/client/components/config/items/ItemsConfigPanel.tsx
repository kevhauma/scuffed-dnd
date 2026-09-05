/**
 * Items Configuration Panel
 *
 * Manages item **templates** with filtering, shop grouping and equipment slot selection.
 *
 * **What a thing is made of is not configured here since TICKET-INV-05** (v4 systems/12). The panel
 * assigned a material and a tier to each template, which made "Battleaxe" unrepresentable without
 * first choosing a metal; the composition is a Player's build now, so the material picker lives on
 * TICKET-INV-06's builder and this panel defines shapes.
 *
 * **Slots are defined in `EquipmentSlotsConfigPanel`, not here** (CR-20). This panel used to carry
 * its own slot list, its own "Add Equipment Slot" button and its own dialog, all of it a second
 * copy of what that panel already does — and `/config/items` mounted both, so the page showed each
 * of those things twice. What is left is the one thing an item needs from a slot: to name it, with
 * a prerequisite note pointing at the page that defines them. Since TICKET-INV-02 that is
 * `/config/equipment` rather than the panel below, so the note names the section by its nav label.
 *
 * **Templates are listed under the shop that sells them** (v4 systems/11, TICKET-ITEM-01). The
 * headings are the ruleset's own words — nine in the source workbook, three or none in somebody
 * else's — and a ruleset that names no shops gets the one flat grid it always had, grouped and
 * filtered by category exactly as before. The category filter still narrows the list; the shops
 * re-head whatever survives it, so a filter cannot leave an empty heading standing.
 *
 * **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 21.1-21.5; v4 systems/11**
 */

import { Button } from '../../ui/Button/Button';
import { Card } from '../../ui/Card/Card';
import { Combobox } from '../../ui/Combobox/Combobox';
import { Text } from '../../ui/Text/Text';
import { ConfigEmptyState } from '../shared/ConfigEmptyState';
import { ConfigPanelShell, NoConfigurationNotice } from '../shared/ConfigPanelShell';
import { ItemCard } from './ItemCard';
import { ItemFormDialog } from './ItemFormDialog';
import { useItemManager } from './useItemManager';

export function ItemsConfigPanel() {
  const {
    config,
    items,
    filteredItems,
    shopGroups,
    equipmentSlots,
    skills,
    skillOptions,
    itemCategories,
    categoryFilter,
    setCategoryFilter,
    search,
    emptyMessage,
    isItemDialogOpen,
    setIsItemDialogOpen,
    editingItemId,
    itemForm,
    handleAddItem,
    handleEditItem,
    handleDeleteItem,
    handleSaveItem,
    blocked,
    dismissBlocked,
  } = useItemManager();

  if (!config) {
    return <NoConfigurationNotice />;
  }

  return (
    <ConfigPanelShell
      title="Items"
      description="Define item templates, what wielding them changes, and where they are worn"
      actions={
        <Button variant="primary" onClick={handleAddItem}>
          Add Item
        </Button>
      }
      prerequisites={[
        // The materials prerequisite went with the fused pair (TICKET-INV-05): a template names no
        // material, so a ruleset with no materials at all can still have a complete item catalog
        ...(equipmentSlots.length === 0
          ? [
              'No equipment slots configured yet. Add them under Configuration → Equipment to make items equippable.',
            ]
          : []),
      ]}
      // Judged on the whole catalog rather than on what survives the two filters, so the box
      // cannot disappear under the User's cursor (TICKET-POL-05)
      search={items.length > 0 ? search : undefined}
      blocked={blocked}
      onCloseBlocked={dismissBlocked}
    >
      <Card className="p-6">
        <div className="flex justify-between items-center mb-4">
          <Text variant="body" className="font-semibold">
            Items
          </Text>

          {/* Category Filter */}
          {itemCategories.length > 0 && (
            <div className="flex items-center gap-2">
              <Text variant="body-small-secondary">Filter by category:</Text>
              <Combobox
                // The adjacent "Filter by category:" is prose rather than a `Label`, and a trigger
                // with no accessible name is one a screen reader announces as its current value
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={[
                  { value: 'all', label: 'All Categories' },
                  ...itemCategories.map((cat) => ({
                    value: cat || '',
                    label: cat || 'Uncategorized',
                  })),
                ]}
                className="w-48"
              />
            </div>
          )}
        </div>

        {/* Items List */}
        {filteredItems.length === 0 ? (
          // The shared card, with the message parameterised (CR-43) — a filter changes what
          // "empty" means here, which is a different sentence rather than a different component.
          // Which of the two filters emptied it is `itemsEmptyMessage`'s answer (TICKET-POL-05)
          <ConfigEmptyState message={emptyMessage} />
        ) : (
          <div className="space-y-6">
            {shopGroups.map((shop) => (
              <div key={shop.label ?? ''} className="space-y-2">
                {/* An unnamed group carries no heading: it is the templates the ruleset put in no
                    shop, and a blank one would be a heading nobody asked for */}
                {shop.label && (
                  <Text variant="h5" as="h3">
                    {shop.label}
                  </Text>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {shop.members.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      equipmentSlots={equipmentSlots}
                      skills={skills}
                      searchTerm={search.term}
                      onEdit={handleEditItem}
                      onDelete={handleDeleteItem}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Item Form Dialog */}
      <ItemFormDialog
        isOpen={isItemDialogOpen}
        isEditing={!!editingItemId}
        form={itemForm}
        equipmentSlots={equipmentSlots}
        skillOptions={skillOptions}
        onClose={() => setIsItemDialogOpen(false)}
        onSave={handleSaveItem}
      />
    </ConfigPanelShell>
  );
}
