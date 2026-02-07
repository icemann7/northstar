/**
 * DraggableWidgetGrid - Reorderable widget container using @dnd-kit
 *
 * Wrap sections/widgets in a sortable grid. Each child must have a unique `id` prop.
 * Widget order is persisted to localStorage under the provided storageKey.
 * Supports optional dashboard presets to filter & reorder widgets.
 */

import { useState, useCallback, useMemo } from 'react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, LayoutGrid, SlidersHorizontal } from 'lucide-react'

/**
 * SortableWidget - Wrapper that makes a child draggable
 */
function SortableWidget({ id, children, isEditMode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled: !isEditMode,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: 'relative',
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`widget-sortable ${isDragging ? 'dragging' : ''}`}
    >
      {isEditMode && (
        <div className="widget-drag-handle" {...attributes} {...listeners}>
          <GripVertical size={14} />
        </div>
      )}
      {children}
    </div>
  )
}

/**
 * DraggableWidgetGrid - Main container
 *
 * @param {Object} props
 * @param {Array<{id: string, label: string, content: React.ReactNode, visible?: boolean}>} props.widgets - Array of widget configs
 * @param {string} props.storageKey - localStorage key for persisting widget order
 * @param {string} [props.className] - Additional CSS class
 * @param {Array<{id: string, label: string, icon: React.ComponentType, widgetIds: string[]}>} [props.presets] - Optional dashboard presets
 * @param {'column'|'wrap'} [props.layout='column'] - Layout mode: 'column' (stacked) or 'wrap' (flex-wrap multi-column)
 */
export default function DraggableWidgetGrid({
  widgets,
  storageKey,
  className = '',
  presets,
  layout = 'column',
}) {
  const [isEditMode, setIsEditMode] = useState(false)
  const presetStorageKey = `${storageKey}-preset`

  // Load saved preset from localStorage (null = custom / no preset)
  const [activePreset, setActivePreset] = useState(() => {
    if (!presets || presets.length === 0) return null
    try {
      const saved = localStorage.getItem(presetStorageKey)
      if (saved && presets.some(p => p.id === saved)) return saved
    } catch {
      /* ignore */
    }
    return null
  })

  // Load saved order from localStorage
  const [widgetOrder, setWidgetOrder] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        // Validate: keep only IDs that exist in widgets, append any new ones
        const widgetIds = widgets.map(w => w.id)
        const validSaved = parsed.filter(id => widgetIds.includes(id))
        const newIds = widgetIds.filter(id => !validSaved.includes(id))
        return [...validSaved, ...newIds]
      }
    } catch {
      /* ignore parse errors */
    }
    return widgets.map(w => w.id)
  })

  // Sensors with activation constraints to prevent accidental drags
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  // Build ordered widgets list, applying preset filter if active
  const orderedWidgets = useMemo(() => {
    const widgetMap = new Map(widgets.map(w => [w.id, w]))

    // If a preset is active, use the preset's widgetIds for order and filtering
    if (activePreset && presets) {
      const preset = presets.find(p => p.id === activePreset)
      if (preset) {
        return preset.widgetIds.map(id => widgetMap.get(id)).filter(w => w && w.visible !== false)
      }
    }

    // Otherwise use custom drag order
    return widgetOrder.map(id => widgetMap.get(id)).filter(w => w && w.visible !== false)
  }, [widgets, widgetOrder, activePreset, presets])

  // Handle drag end - also switches to custom mode if a preset was active
  const handleDragEnd = useCallback(
    event => {
      const { active, over } = event
      if (!over || active.id === over.id) return

      // If a preset is active, switching to custom: seed widgetOrder from current preset order
      if (activePreset && presets) {
        const preset = presets.find(p => p.id === activePreset)
        if (preset) {
          const presetOrder = preset.widgetIds
          const oldIndex = presetOrder.indexOf(active.id)
          const newIndex = presetOrder.indexOf(over.id)
          const newOrder = arrayMove([...presetOrder], oldIndex, newIndex)
          // Also include any widget IDs not in the preset
          const allIds = widgets.map(w => w.id)
          const remaining = allIds.filter(id => !newOrder.includes(id))
          const fullOrder = [...newOrder, ...remaining]
          setWidgetOrder(fullOrder)
          try {
            localStorage.setItem(storageKey, JSON.stringify(fullOrder))
          } catch {
            /* ignore */
          }
          setActivePreset(null)
          try {
            localStorage.removeItem(presetStorageKey)
          } catch {
            /* ignore */
          }
          return
        }
      }

      setWidgetOrder(prev => {
        const oldIndex = prev.indexOf(active.id)
        const newIndex = prev.indexOf(over.id)
        const newOrder = arrayMove(prev, oldIndex, newIndex)
        // Persist to localStorage
        try {
          localStorage.setItem(storageKey, JSON.stringify(newOrder))
        } catch {
          /* ignore */
        }
        return newOrder
      })
    },
    [storageKey, activePreset, presets, widgets, presetStorageKey]
  )

  // Select a preset
  const handleSelectPreset = useCallback(
    presetId => {
      setActivePreset(presetId)
      try {
        localStorage.setItem(presetStorageKey, presetId)
      } catch {
        /* ignore */
      }
    },
    [presetStorageKey]
  )

  // Switch to custom mode (revert to user drag order)
  const handleCustomMode = useCallback(() => {
    setActivePreset(null)
    try {
      localStorage.removeItem(presetStorageKey)
    } catch {
      /* ignore */
    }
  }, [presetStorageKey])

  // Reset to default order
  const handleReset = useCallback(() => {
    const defaultOrder = widgets.map(w => w.id)
    setWidgetOrder(defaultOrder)
    setActivePreset(null)
    try {
      localStorage.removeItem(storageKey)
    } catch {
      /* ignore */
    }
    try {
      localStorage.removeItem(presetStorageKey)
    } catch {
      /* ignore */
    }
  }, [widgets, storageKey, presetStorageKey])

  return (
    <div className={`widget-grid ${layout === 'wrap' ? 'widget-grid-wrap' : ''} ${className}`}>
      <div className="widget-grid-controls">
        {presets && presets.length > 0 && (
          <div className="widget-preset-bar">
            <span className="widget-preset-label">Presets:</span>
            {presets.map(preset => {
              const Icon = preset.icon
              return (
                <button
                  key={preset.id}
                  className={`widget-preset-btn ${activePreset === preset.id ? 'active' : ''}`}
                  onClick={() => handleSelectPreset(preset.id)}
                  aria-label={`Apply ${preset.label} preset`}
                >
                  <Icon size={12} />
                  {preset.label}
                </button>
              )
            })}
            <button
              className={`widget-preset-btn ${activePreset === null ? 'active' : ''}`}
              onClick={handleCustomMode}
              aria-label="Use custom widget layout"
            >
              <SlidersHorizontal size={12} />
              Custom
            </button>
          </div>
        )}

        <button
          className={`widget-grid-toggle ${isEditMode ? 'active' : ''}`}
          onClick={() => setIsEditMode(!isEditMode)}
          aria-label={isEditMode ? 'Done reordering' : 'Reorder widgets'}
        >
          <LayoutGrid size={14} />
          {isEditMode ? 'Done' : 'Customize Layout'}
        </button>
        {isEditMode && (
          <button className="widget-grid-reset" onClick={handleReset}>
            Reset Order
          </button>
        )}
      </div>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext
          items={orderedWidgets.map(w => w.id)}
          strategy={verticalListSortingStrategy}
        >
          {orderedWidgets.map(widget => (
            <SortableWidget key={widget.id} id={widget.id} isEditMode={isEditMode}>
              {widget.content}
            </SortableWidget>
          ))}
        </SortableContext>
      </DndContext>
    </div>
  )
}
