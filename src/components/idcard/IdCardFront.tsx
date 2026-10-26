import React from 'react';
import { User } from 'lucide-react';
import { IdCardData } from '../../types/idCard';

interface IdCardFrontProps {
  data: IdCardData;
  cardRef?: any;
  className?: string;
  id?: string;
}

export const IdCardFront: React.FC<IdCardFrontProps> = ({
  data,
  cardRef,
  className = '',
  id = 'cmk-id-card-front',
}) => {
  const companyName = data.company?.name || 'CMK ELECTRO POWER PVT LTD';

  // Render stylized footer with "C" in teal, "M" in black, and rest in teal
  const renderStyledFooter = () => {
    const upper = companyName.toUpperCase();
    if (upper.startsWith('CMK')) {
      const rest = upper.slice(2); // "K ELECTRO POWER PVT LTD..."
      return (
        <span
          style={{
            fontFamily: "'Times New Roman', Times, serif",
            fontWeight: 'bold',
            fontSize: '13px',
            letterSpacing: '0.4px',
            display: 'inline-block',
          }}
        >
          <span style={{ color: '#31849B' }}>C</span>
          <span style={{ color: '#000000' }}>M</span>
          <span style={{ color: '#31849B' }}>{rest}</span>
        </span>
      );
    }
    return (
      <span
        style={{
          fontFamily: "'Times New Roman', Times, serif",
          fontWeight: 'bold',
          fontSize: '13px',
          color: '#31849B',
        }}
      >
        {upper}
      </span>
    );
  };

  const displayName = `${data.salutation ? `${data.salutation} ` : ''}${data.fullName}`.trim();

  return (
    <div
      ref={cardRef}
      id={id}
      className={`select-none text-black ${className}`}
      style={{
        width: '348px',
        height: '491px',
        minWidth: '348px',
        minHeight: '491px',
        maxWidth: '348px',
        maxHeight: '491px',
        backgroundColor: '#4BACBE',
        padding: '3px',
        boxSizing: 'border-box',
        position: 'relative',
        fontFamily: "Calibri, 'Segoe UI', Arial, sans-serif",
        color: '#000000',
        overflow: 'hidden',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
      }}
    >
      {/* Middle white gap layer matching the PDF's 1.0 pt separation */}
      <div
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: '#ffffff',
          padding: '1.5px',
          boxSizing: 'border-box',
        }}
      >
        {/* Inner thin teal border layer matching the PDF's 1.0 pt inner border */}
        <div
          style={{
            width: '100%',
            height: '100%',
            border: '1px solid #4BACBE',
            backgroundColor: '#ffffff',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '12px 14px 8px 14px',
            overflow: 'hidden',
          }}
        >
          {/* 1. Centered Company Logo */}
          <div
            style={{
              height: '72px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <img
              src={data.company?.logoUrl || '/cmk-card-logo.png'}
              alt={companyName}
              style={{
                maxHeight: '72px',
                maxWidth: '175px',
                objectFit: 'contain',
              }}
              crossOrigin="anonymous"
              onError={(e) => {
                if (e.currentTarget.src !== window.location.origin + '/cmk-card-logo.png') {
                  e.currentTarget.src = '/cmk-card-logo.png';
                }
              }}
            />
          </div>

          {/* 2. Centered Photo with Thin Black Double Frame (Aspect 0.866) */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              margin: '2px 0',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                border: '1px solid #000000',
                padding: '2px',
                backgroundColor: '#ffffff',
                display: 'inline-block',
              }}
            >
              <div
                style={{
                  width: '104px',
                  height: '120px',
                  border: '1px solid #000000',
                  backgroundColor: '#f1f5f9',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {data.photoUrl ? (
                  <img
                    src={data.photoUrl}
                    alt={displayName}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                    crossOrigin="anonymous"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#94a3b8',
                      padding: '8px',
                    }}
                  >
                    <User style={{ width: '40px', height: '40px', strokeWidth: 1.5 }} />
                    <span style={{ fontSize: '8px', fontWeight: 500, marginTop: '4px' }}>
                      No Photo
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 3. Centered Bold Employee Name */}
          <div
            style={{
              textAlign: 'center',
              padding: '0 8px',
              margin: '2px 0 4px 0',
              flexShrink: 0,
            }}
          >
            <h3
              style={{
                fontWeight: 'bold',
                fontSize: '14.5px',
                lineHeight: 1.25,
                color: '#000000',
                margin: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={displayName}
            >
              {displayName || 'Test Employee'}
            </h3>
          </div>

          {/* 4. Aligned Label/Value Rows using Rock-Solid HTML Table */}
          <div
            style={{
              width: '100%',
              maxWidth: '272px',
              margin: '0 auto',
              flexShrink: 0,
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                fontSize: '12px',
                lineHeight: '1.4',
                color: '#000000',
              }}
            >
              <tbody>
                <tr>
                  <td
                    style={{
                      width: '104px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    Employee Code
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    {data.employeeCode || '-'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      width: '104px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    Designation
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                    title={data.designation}
                  >
                    {data.designation || '-'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      width: '104px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    Mobile No.
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '1.5px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    {data.mobile || '-'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 5. Authorized Signatory */}
          <div
            style={{
              width: '100%',
              maxWidth: '272px',
              margin: '3px auto 0 auto',
              fontSize: '12px',
              color: '#000000',
              textAlign: 'left',
              flexShrink: 0,
            }}
          >
            <span>Authorized Signatory: ____________</span>
          </div>

          {/* 6. Styled Footer: Serif Bold Teal with Black 'M' */}
          <div
            style={{
              width: '100%',
              textAlign: 'center',
              paddingTop: '6px',
              paddingBottom: '2px',
              flexShrink: 0,
            }}
          >
            {renderStyledFooter()}
          </div>
        </div>
      </div>
    </div>
  );
};
