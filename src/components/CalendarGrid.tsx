import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PlannerEvent, UserSettings } from '../services/plannerService';
import { cn, formatHour } from '../lib/utils';
import { CheckCircle2, Clock, MoreVertical, Plus, Trash2 } from 'lucide-react';

interface CalendarGridProps {
  events: PlannerEvent[];
  settings: UserSettings;
  onEditEvent: (event: PlannerEvent) => void;
  onAddEvent: (day: number, hour: number) => void;
  onToggleComplete: (event: PlannerEvent) => void;
  onDeleteEvent: (id: string) => void;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function CalendarGrid({ 
  events, 
  settings, 
  onEditEvent, 
  onAddEvent, 
  onToggleComplete,
  onDeleteEvent
}: CalendarGridProps) {
  const { hourGrouping, fontSize, fontAlignment, accentColor } = settings;
  
  const hourBlocks = useMemo(() => {
    const blocks = [];
    for (let i = 0; i < 24; i += hourGrouping) {
      blocks.push({
        start: i,
        end: Math.min(i + hourGrouping, 24)
      });
    }
    return blocks;
  }, [hourGrouping]);

  const getEventsForCell = (dayIndex: number, startHour: number, endHour: number) => {
    return events.filter(e => 
      e.dayIndex === dayIndex && 
      e.startHour >= startHour && 
      e.startHour < endHour
    );
  };

  const alignmentClass = {
    left: 'text-left',
    center: 'text-center',
    right: 'text-right'
  }[fontAlignment];

  const fontSizeClass = {
    xs: 'text-xs',
    sm: 'text-sm',
    base: 'text-base',
    lg: 'text-lg',
    xl: 'text-xl'
  }[fontSize];

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-black/50 border border-white/10 rounded-xl">
      {/* Header Row */}
      <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-white/10 bg-white/5 sticky top-0 z-20">
        <div className="p-3 border-r border-white/10 text-white/40 text-[10px] font-mono uppercase tracking-widest flex items-center justify-center">
          Time
        </div>
        {DAYS.map((day, i) => (
          <div key={day} className="p-3 text-center border-r border-white/10 last:border-r-0">
            <span className="text-white font-medium text-sm">{day}</span>
          </div>
        ))}
      </div>

      {/* Grid Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {hourBlocks.map((block) => (
          <div key={block.start} className="grid grid-cols-[80px_repeat(7,1fr)] min-h-[100px] border-b border-white/10 hover:bg-white/[0.02] transition-colors group">
            {/* Hour Label */}
            <div className="border-r border-white/10 p-2 flex flex-col justify-center items-center bg-white/[0.01]">
              <span className="text-white/60 font-mono text-[11px]">
                {formatHour(block.start)}
              </span>
              {block.end - block.start > 1 && (
                <span className="text-white/20 text-[9px] mt-0.5">
                  to {formatHour(block.end === 24 ? 0 : block.end)}
                </span>
              )}
            </div>

            {/* Day Columns */}
            {DAYS.map((_, dayIdx) => {
              const cellEvents = getEventsForCell(dayIdx, block.start, block.end);
              return (
                <div 
                  key={dayIdx} 
                  className="relative p-2 border-r border-white/5 last:border-r-0 group/cell overflow-y-auto max-h-[200px]"
                  onClick={() => cellEvents.length === 0 && onAddEvent(dayIdx, block.start)}
                >
                  <AnimatePresence mode="popLayout">
                    {cellEvents.map((event) => (
                      <motion.div
                        layout
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        key={event.id}
                        className={cn(
                          "relative mb-2 p-2 rounded-lg border cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]",
                          event.completed 
                            ? "bg-white/5 border-white/10 opacity-60" 
                            : "bg-white/10 border-white/20 shadow-lg"
                        )}
                        style={{ 
                          borderLeftWidth: '4px', 
                          borderLeftColor: !event.completed ? (event.color || accentColor) : 'rgba(255,255,255,0.2)' 
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditEvent(event);
                        }}
                      >
                        <div className={cn("mb-1 font-medium leading-tight", fontSizeClass, alignmentClass, event.completed && "line-through text-white/40")}>
                          {event.title}
                        </div>
                        
                        <div className="flex items-center justify-between mt-2 gap-2">
                          <div className="flex items-center gap-1 text-[10px] text-white/30 font-mono italic">
                            <Clock className="w-3 h-3" />
                            {formatHour(event.startHour)}
                          </div>
                          
                          <div className="flex items-center gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleComplete(event);
                              }}
                              className={cn(
                                "p-1 rounded-md transition-colors",
                                event.completed ? "text-green-400 hover:bg-green-400/20" : "text-white/20 hover:bg-white/10"
                              )}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteEvent(event.id);
                              }}
                              className="p-1 rounded-md text-white/10 hover:text-red-400 hover:bg-red-400/20 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {/* Add Button for empty Cell (Visual Only on Hover) */}
                  <button 
                    className="absolute inset-0 w-full h-full opacity-0 group-hover/cell:opacity-100 flex items-center justify-center transition-opacity pointer-events-none"
                  >
                    <Plus className="w-6 h-6 text-white/10 p-1 bg-white/5 rounded-full" />
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
