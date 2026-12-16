"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import {
    closestCenter,
    DndContext,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
} from "@dnd-kit/core";
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";

type SortableProps = {
    ids: string[]; // the items, in their current order
    onReorder: (ids: string[]) => void; // called once per drop, with every id in the new order
    children: ReactNode;
};

// a vertical list whose items (each using useSortableItem) can be dragged into a new order
export function Sortable({ ids, onReorder, children }: SortableProps) {
    // the same id on the server and in the browser, or hydration fails
    const id = useId();
    const sensors = useSensors(
        // mouse and touch
        useSensor(PointerSensor),
        // Space to pick up, arrow keys to move, Space to drop
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    function onDragEnd({ active, over }: DragEndEvent) {
        // dropped outside the list, or where it started
        if (!over || active.id === over.id) return;
        onReorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
    }

    return (
        <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                {children}
            </SortableContext>
        </DndContext>
    );
}

// for one item inside <Sortable>: setNodeRef as the item's ref, style on the item, handle on its drag handle
export function useSortableItem(id: string, disabled: boolean) {
    const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id, disabled });
    const style: CSSProperties = {
        // up and down only
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
        // the dragged item stays above the others
        position: "relative",
        zIndex: isDragging ? 1 : undefined,
    };
    return { setNodeRef, style, handle: { ...attributes, ...listeners } };
}
