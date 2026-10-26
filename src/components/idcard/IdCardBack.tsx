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
            padding: '14px 14px 10px 14px',
            overflow: 'hidden',
          }}
        >
          {/* Top Block: Aligned Medical & Emergency rows via HTML Table */}
          <div
            style={{
              width: '100%',
              maxWidth: '280px',
              margin: '0 auto',
              flexShrink: 0,
            }}
          >
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                tableLayout: 'fixed',
                fontSize: '11.5px',
                lineHeight: '1.4',
                color: '#000000',
              }}
            >
              <tbody>
                <tr>
                  <td
                    style={{
                      width: '118px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '1px 0',
                    }}
                  >
                    Blood Group
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1px 0',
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
                      padding: '1px 0',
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
                      padding: '1px 0',
                    }}
                  >
                    Date Of Birth
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1px 0',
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
                      padding: '1px 0',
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
                      padding: '1px 0',
                    }}
                  >
                    Date Of Joining
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1px 0',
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
                      padding: '1px 0',
                    }}
                  >
                    {data.dateOfJoining || '-'}
                  </td>
                </tr>

                {/* Spacer between basic info and emergency contact */}
                <tr>
                  <td colSpan={3} style={{ height: '5px' }}></td>
                </tr>

                <tr>
                  <td
                    style={{
                      width: '118px',
                      whiteSpace: 'nowrap',
                      verticalAlign: 'middle',
                      padding: '1px 0',
                    }}
                  >
                    Emergency Contact
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1px 0',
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
                      padding: '1px 0',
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
                      padding: '1px 0',
                    }}
                  >
                    Relation
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1px 0',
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
                      padding: '1px 0',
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
                      padding: '1px 0',
                    }}
                  >
                    Contact No.
                  </td>
                  <td
                    style={{
                      width: '14px',
                      textAlign: 'center',
                      verticalAlign: 'middle',
                      padding: '1px 0',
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
                      padding: '1px 0',
                    }}
                  >
                    {data.emergencyContact?.phone || '-'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Divider 1 */}
          <div
            style={{
              width: '85%',
              height: '2px',
              backgroundColor: '#4BACBE',
              borderRadius: '2px',
              margin: '6px auto',
              flexShrink: 0,
            }}
          />

          {/* Middle Block: Resident Address */}
          <div
            style={{
              textAlign: 'center',
              padding: '0 8px',
              flexShrink: 0,
            }}
          >
            <h4
              style={{
                fontWeight: 'bold',
                fontSize: '13px',
                color: '#31849B',
                margin: '0 0 3px 0',
                letterSpacing: '0.3px',
              }}
            >
              Resident Address
            </h4>
            <p
              style={{
                textAlign: 'center',
                fontSize: '10px',
                lineHeight: '1.3',
                color: '#000000',
                maxWidth: '270px',
                margin: '0 auto',
                wordBreak: 'break-word',
              }}
              title={data.residentAddress}
            >
              {data.residentAddress || '-'}
            </p>
          </div>

          {/* Divider 2 */}
          <div
            style={{
              width: '85%',
              height: '2px',
              backgroundColor: '#4BACBE',
              borderRadius: '2px',
              margin: '6px auto',
              flexShrink: 0,
            }}
          />

          {/* Bottom Block: Company Address */}
          <div
            style={{
              textAlign: 'center',
              padding: '0 4px',
              flexShrink: 0,
            }}
          >
            <h4
              style={{
                fontWeight: 'bold',
                fontSize: '13px',
                color: '#31849B',
                margin: '0 0 3px 0',
                letterSpacing: '0.3px',
              }}
            >
              Company Address
            </h4>
            <p
              style={{
                textAlign: 'center',
                fontSize: '9px',
                lineHeight: '1.25',
                color: '#000000',
                maxWidth: '280px',
                margin: '0 auto',
              }}
            >
              {data.company?.address ||
                'Survey No. 150, Plot no. 11, J K Industrial, Lothda, Kotda Sangani State Highway, Rajkot, Gujarat – 360002'}
            </p>
            <p style={{ textAlign: 'center', fontSize: '9px', color: '#000000', margin: '2px 0 0 0' }}>
              Contact No. : {data.company?.contactNo || '9512700227'}
            </p>
            <p style={{ textAlign: 'center', fontSize: '9px', color: '#000000', margin: '1px 0 0 0' }}>
              E-Mail : {data.company?.email || 'hr@cmkindia.com'},
            </p>
            <p style={{ textAlign: 'center', fontSize: '9px', color: '#000000', margin: '1px 0 0 0' }}>
              Web: {data.company?.website || 'www.cmkelectropower.com'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
