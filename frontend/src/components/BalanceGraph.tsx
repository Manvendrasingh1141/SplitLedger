import React, { useEffect, useRef } from 'react';

interface Settlement {
  from: string;
  to: string;
  amount: number;
}

interface Member {
  userId: string;
  name: string;
  net: number;
}

interface BalanceGraphProps {
  members: Member[];
  settlements: Settlement[];
  currencySymbol: string;
  onSettleUp: (settlement: Settlement) => void;
}

export const BalanceGraph: React.FC<BalanceGraphProps> = ({ members, settlements, currencySymbol, onSettleUp }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Filter out members with exactly 0 net balance
  const activeMembers = members; // members.filter((m) => Math.abs(m.net) > 0.01);

  if (activeMembers.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-text-secondary">
        No active balances to display.
      </div>
    );
  }

  const width = 600;
  const height = 400;
  const cx = width / 2;
  const cy = height / 2;
  const radius = 140;

  // Calculate node positions
  const nodes = activeMembers.map((member, i) => {
    const angle = (i / activeMembers.length) * 2 * Math.PI - Math.PI / 2;
    return {
      ...member,
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    };
  });

  const getNode = (id: string) => nodes.find((n) => n.userId === id);

  return (
    <div className="relative w-full overflow-hidden flex flex-col items-center" ref={containerRef}>
      <svg width={width} height={height} className="max-w-full">
        <defs>
          <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#8B949E" />
          </marker>
        </defs>

        {/* Draw edges */}
        {settlements.map((settlement, idx) => {
          const source = getNode(settlement.from);
          const target = getNode(settlement.to);
          if (!source || !target) return null;

          const dx = target.x - source.x;
          const dy = target.y - source.y;
          const angle = Math.atan2(dy, dx);
          
          // Offset by node radius
          const nodeRadius = 30;
          const startX = source.x + nodeRadius * Math.cos(angle);
          const startY = source.y + nodeRadius * Math.sin(angle);
          const endX = target.x - (nodeRadius + 5) * Math.cos(angle);
          const endY = target.y - (nodeRadius + 5) * Math.sin(angle);

          const midX = (startX + endX) / 2;
          const midY = (startY + endY) / 2;

          return (
            <g key={idx}>
              <line
                x1={startX}
                y1={startY}
                x2={endX}
                y2={endY}
                stroke="#8B949E"
                strokeWidth="2"
                markerEnd="url(#arrowhead)"
                className="transition-all duration-500"
              />
              <rect
                x={midX - 30}
                y={midY - 10}
                width="60"
                height="20"
                fill="#161B22"
                rx="4"
              />
              <text
                x={midX}
                y={midY + 4}
                fill="#E6EDF3"
                fontSize="12"
                fontFamily="JetBrains Mono"
                textAnchor="middle"
                className="font-medium"
              >
                {currencySymbol}{settlement.amount.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Draw nodes */}
        {nodes.map((node) => {
          const isDebtor = node.net < -0.01;
          const isCreditor = node.net > 0.01;

          return (
            <g key={node.userId} className="transition-transform hover:scale-105 cursor-pointer">
              {isDebtor && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="34"
                  fill="#F85149"
                  opacity="0.2"
                  className="animate-pulse"
                />
              )}
              <circle
                cx={node.x}
                cy={node.y}
                r="30"
                fill={isCreditor ? '#00D4AA' : '#1C2128'}
                stroke={isDebtor ? '#F85149' : isCreditor ? '#00D4AA' : '#30363D'}
                strokeWidth="2"
              />
              <text
                x={node.x}
                y={node.y + 4}
                fill={isCreditor ? '#0D1117' : '#E6EDF3'}
                fontSize="14"
                fontWeight="600"
                textAnchor="middle"
              >
                {node.name.charAt(0).toUpperCase()}
              </text>
              <text
                x={node.x}
                y={node.y + 45}
                fill="#8B949E"
                fontSize="12"
                textAnchor="middle"
              >
                {node.name}
              </text>
            </g>
          );
        })}
      </svg>
      
      {settlements.length > 0 && (
        <div className="mt-8 w-full max-w-2xl">
          <h3 className="text-lg font-semibold mb-4">Settlements to Make</h3>
          <div className="space-y-3">
            {settlements.map((s, i) => {
              const fromName = getNode(s.from)?.name || 'Unknown';
              const toName = getNode(s.to)?.name || 'Unknown';
              return (
                <div key={i} className="card p-4 flex items-center justify-between">
                  <div>
                    <span className="font-medium text-text-primary">{fromName}</span>
                    <span className="text-text-secondary mx-2">pays</span>
                    <span className="font-medium text-text-primary">{toName}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono font-bold text-danger">{currencySymbol}{s.amount.toFixed(2)}</span>
                    <button 
                      onClick={() => onSettleUp(s)}
                      className="btn-secondary text-sm py-1.5"
                    >
                      Settle Up
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
