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
  const rawCompanyName = data.company?.name;
  const companyName = (rawCompanyName && rawCompanyName !== 'CMK Enterprise HQ')
    ? rawCompanyName
    : 'CMK ELECTRO POWER PVT LTD';

  // Render stylized footer with "C" in brand blue (#004882), "M" in black, and rest in brand blue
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
            lineHeight: '1.3',
          }}
        >
          <span style={{ color: '#004882' }}>C</span>
          <span style={{ color: '#000000' }}>M</span>
          <span style={{ color: '#004882' }}>{rest}</span>
        </span>
      );
    }
    return (
      <span
        style={{
          fontFamily: "'Times New Roman', Times, serif",
          fontWeight: 'bold',
          fontSize: '13px',
          color: '#004882',
          lineHeight: '1.3',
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
        backgroundColor: '#004882',
        padding: '3px',
        boxSizing: 'border-box',
        position: 'relative',
        fontFamily: "Calibri, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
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
        {/* Inner thin border layer matching brand blue (#004882) */}
        <div
          style={{
            width: '100%',
            height: '100%',
            border: '1px solid #004882',
            backgroundColor: '#ffffff',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            padding: '12px 14px 10px 14px',
            overflow: 'visible',
          }}
        >
          {/* 1. Centered Official CMK Company Logo (from uploads/CMK LOGO (1).png) */}
          <div
            style={{
              height: '74px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              marginBottom: '2px',
            }}
          >
            <img
              src="/cmk-card-logo.png"
              alt={companyName}
              style={{
                maxHeight: '74px',
                maxWidth: '185px',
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
              margin: '2px 0 6px 0',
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

          {/* 3. Centered Bold Employee Name - With generous lineHeight & padding so text is NEVER cut off */}
          <div
            style={{
              textAlign: 'center',
              padding: '2px 8px 4px 8px',
              minHeight: '26px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              overflow: 'visible',
            }}
          >
            <div
              style={{
                fontWeight: 'bold',
                fontSize: '15px',
                lineHeight: '1.4',
                color: '#000000',
                textAlign: 'center',
                overflow: 'visible',
                wordBreak: 'break-word',
              }}
              title={displayName}
            >
              {displayName || 'Test Employee'}
            </div>
          </div>

          {/* 4. Aligned Label/Value Rows using Fixed HTML Table */}
          <div
            style={{
              width: '100%',
              maxWidth: '272px',
              margin: '6px auto 0 auto',
              flexShrink: 0,
              overflow: 'visible',
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                fontSize: '12px',
                lineHeight: '1.5',
                color: '#000000',
                overflow: 'visible',
              }}
            >
              <tbody>
                <tr>
                  <td
                    style={{
                      width: '106px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                      overflow: 'visible',
                    }}
                  >
                    Employee Code
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                      overflow: 'visible',
                    }}
                  >
                    {data.employeeCode || '-'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      width: '106px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                      overflow: 'visible',
                    }}
                  >
                    Designation
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                      overflow: 'visible',
                    }}
                    title={data.designation}
                  >
                    {data.designation || '-'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      width: '106px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                      overflow: 'visible',
                    }}
                  >
                    Mobile No.
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '3px 0',
                      fontWeight: 'normal',
                      overflow: 'visible',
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
              margin: '10px auto 0 auto',
              fontSize: '12px',
              lineHeight: '1.4',
              color: '#000000',
              textAlign: 'left',
              flexShrink: 0,
              overflow: 'visible',
            }}
          >
            <span>Authorized Signatory: ____________</span>
          </div>

          {/* Flexible vertical spacer to push footer cleanly to bottom without tearing gaps */}
          <div style={{ flex: 1 }} />

          {/* 6. Styled Footer: Serif Bold Brand Blue with Black 'M' */}
          <div
            style={{
              width: '100%',
              textAlign: 'center',
              paddingTop: '4px',
              paddingBottom: '2px',
              flexShrink: 0,
              overflow: 'visible',
            }}
          >
            {renderStyledFooter()}
          </div>
        </div>
      </div>
    </div>
  );
};
