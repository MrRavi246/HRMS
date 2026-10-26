import React from 'react';
import { IdCardData } from '../../types/idCard';

interface IdCardBackProps {
  data: IdCardData;
  cardRef?: any;
  className?: string;
  id?: string;
}

export const IdCardBack: React.FC<IdCardBackProps> = ({
  data,
  cardRef,
  className = '',
  id = 'cmk-id-card-back',
}) => {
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
            padding: '14px 14px 10px 14px',
            overflow: 'visible',
          }}
        >
          {/* Top Block: Aligned Medical & Emergency rows via HTML Table */}
          <div
            style={{
              width: '100%',
              maxWidth: '280px',
              margin: '0 auto',
              flexShrink: 0,
              overflow: 'visible',
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                fontSize: '11.5px',
                lineHeight: '1.5',
                color: '#000000',
                overflow: 'visible',
              }}
            >
              <tbody>
                <tr>
                  <td
                    style={{
                      width: '118px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    Blood Group
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    {data.bloodGroup || '-'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      width: '118px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    Date Of Birth
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    {data.dateOfBirth || '-'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      width: '118px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    Date Of Joining
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    {data.dateOfJoining || '-'}
                  </td>
                </tr>

                {/* Spacer between basic info and emergency contact */}
                <tr>
                  <td colSpan={3} style={{ height: '6px' }}></td>
                </tr>

                <tr>
                  <td
                    style={{
                      width: '118px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    Emergency Contact
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                    title={data.emergencyContact?.name}
                  >
                    {data.emergencyContact?.name || '-'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      width: '118px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    Relation
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    {data.emergencyContact?.relation || '-'}
                  </td>
                </tr>
                <tr>
                  <td
                    style={{
                      width: '118px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    Contact No.
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                    }}
                  >
                    :
                  </td>
                  <td
                    style={{
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '2.5px 0',
                      overflow: 'visible',
                    }}
                  >
                    {data.emergencyContact?.phone || '-'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Divider 1 - CMK Brand Blue #004882 */}
          <div
            style={{
              width: '85%',
              height: '2px',
              backgroundColor: '#004882',
              borderRadius: '2px',
              margin: '8px auto',
              flexShrink: 0,
            }}
          />

          {/* Middle Block: Resident Address */}
          <div
            style={{
              textAlign: 'center',
              padding: '0 8px',
              flexShrink: 0,
              overflow: 'visible',
            }}
          >
            <h4
              style={{
                fontWeight: 'bold',
                fontSize: '13px',
                color: '#004882',
                margin: '0 0 3px 0',
                letterSpacing: '0.3px',
                lineHeight: '1.3',
              }}
            >
              Resident Address
            </h4>
            <div
              style={{
                textAlign: 'center',
                fontSize: '10.5px',
                lineHeight: '1.4',
                color: '#000000',
                maxWidth: '270px',
                margin: '0 auto',
                minHeight: '22px',
                wordBreak: 'break-word',
                overflow: 'visible',
              }}
              title={data.residentAddress}
            >
              {data.residentAddress || '-'}
            </div>
          </div>

          {/* Divider 2 - CMK Brand Blue #004882 */}
          <div
            style={{
              width: '85%',
              height: '2px',
              backgroundColor: '#004882',
              borderRadius: '2px',
              margin: '8px auto',
              flexShrink: 0,
            }}
          />

          {/* Bottom Block: Company Address */}
          <div
            style={{
              textAlign: 'center',
              padding: '0 4px',
              flexShrink: 0,
              overflow: 'visible',
            }}
          >
            <h4
              style={{
                fontWeight: 'bold',
                fontSize: '13px',
                color: '#004882',
                margin: '0 0 3px 0',
                letterSpacing: '0.3px',
                lineHeight: '1.3',
              }}
            >
              Company Address
            </h4>
            <div
              style={{
                textAlign: 'center',
                fontSize: '9.5px',
                lineHeight: '1.3',
                color: '#000000',
                maxWidth: '280px',
                margin: '0 auto',
                overflow: 'visible',
              }}
            >
              {(!data.company?.address || data.company.address.includes('CMK Enterprise HQ'))
                ? 'Survey No. 150, Plot no. 11, J K Industrial, Lothda, Kotda Sangani State Highway, Rajkot, Gujarat - 360002'
                : data.company.address}
            </div>
            <div style={{ textAlign: 'center', fontSize: '9.5px', color: '#000000', marginTop: '2px', lineHeight: '1.3' }}>
              Contact No. : {data.company?.contactNo || '9512700227'}
            </div>
            <div style={{ textAlign: 'center', fontSize: '9.5px', color: '#000000', marginTop: '1px', lineHeight: '1.3' }}>
              E-Mail : {data.company?.email || 'hr@cmkindia.com'},
            </div>
            <div style={{ textAlign: 'center', fontSize: '9.5px', color: '#000000', marginTop: '1px', lineHeight: '1.3' }}>
              Web: {data.company?.website || 'www.cmkelectropower.com'}
            </div>
          </div>

          {/* Flexible bottom spacer */}
          <div style={{ flex: 1 }} />
        </div>
      </div>
    </div>
  );
};
